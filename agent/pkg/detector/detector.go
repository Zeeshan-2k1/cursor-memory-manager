// Package detector implements PRD §3.5 lightweight breaking-change heuristics on diffs.
package detector

import (
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
)

// Result summarizes whether the diff looks like a breaking change.
type Result struct {
	IsBreaking bool
	Category   string // "schema" | "api" | "config" | ""
	Details    string
}

var (
	rePrismaModel    = regexp.MustCompile(`(?m)\bmodel\s+\w+`)
	rePrismaRelation = regexp.MustCompile(`@relation\s*\(`)
	reSQLAlter       = regexp.MustCompile(`(?i)\bALTER\s+TABLE\b`)
	reSQLDropCol     = regexp.MustCompile(`(?i)\bDROP\s+COLUMN\b`)
	reSQLAddNotNull  = regexp.MustCompile(`(?i)\bADD\s+COLUMN\s+[^;\n]+\s+NOT\s+NULL\b`)
	reSQLDropTable   = regexp.MustCompile(`(?i)\bDROP\s+TABLE\b`)
	reSQLCreateIndex = regexp.MustCompile(`(?i)\bCREATE\s+(UNIQUE\s+)?INDEX\b`)
	reMigrationPath  = regexp.MustCompile(`(?i)(/|^)(migrations|prisma/migrations)/`)

	reExportType  = regexp.MustCompile(`(?m)export\s+(type|interface)\s+\w+`)
	reGraphQLType = regexp.MustCompile(`(?m)(type|input|interface)\s+\w+`)

	reExpressRoute  = regexp.MustCompile(`(?m)\.(?:get|post|put|patch|delete)\s*\(`)
	reFastifyRoute  = regexp.MustCompile(`(?m)fastify\.(?:get|post|put|patch|delete)\s*\(`)
	reTRPCProcedure = regexp.MustCompile(`(?m)\.(?:query|mutation|subscription)\s*\(`)
	reGoHandleFunc  = regexp.MustCompile(`(?m)http\.HandleFunc\s*\(`)
	reOpenAPIPaths  = regexp.MustCompile(`(?m)\"paths\"\s*:`)
	reProtoService  = regexp.MustCompile(`(?m)^\s*service\s+\w+`)
	reProtoRPC      = regexp.MustCompile(`(?m)rpc\s+\w+\s*\(`)

	reEnvKeyLine = regexp.MustCompile(`(?m)^[+-]?[A-Z][A-Z0-9_]*=`)
	reDockerPort = regexp.MustCompile(`(?m)(?:^\s*-\s*\")?([0-9]+):([0-9]+)`)
	rePkgLine    = regexp.MustCompile(`(?m)^([+-])\s*\"([^\"]+)\"\s*:\s*\"\^?([0-9]+)\.`)
	reGoModReq   = regexp.MustCompile(`(?m)^([+-])require\s+(\S+)\s+v([0-9]+)\.`)
)

// Analyze inspects unified diff text plus changed file paths (repo-relative).
func Analyze(diff string, changedFiles []string) Result {
	diff = truncate(diff, 64_000)
	if hit, d := matchSchema(diff, changedFiles); hit {
		return Result{IsBreaking: true, Category: "schema", Details: d}
	}
	if hit, d := matchAPI(diff, changedFiles); hit {
		return Result{IsBreaking: true, Category: "api", Details: d}
	}
	if hit, d := matchConfig(diff, changedFiles); hit {
		return Result{IsBreaking: true, Category: "config", Details: d}
	}
	return Result{IsBreaking: false, Category: "", Details: ""}
}

func truncate(s string, max int) string {
	if len(s) <= max {
		return s
	}
	return s[:max]
}

func matchSchema(diff string, files []string) (bool, string) {
	for _, p := range files {
		bp := strings.ToLower(filepath.ToSlash(p))
		switch {
		case strings.HasSuffix(bp, ".prisma"):
			if rePrismaModel.MatchString(diff) || rePrismaRelation.MatchString(diff) {
				return true, "Prisma schema change"
			}
		case reMigrationPath.MatchString(bp):
			return true, "database migration path touched"
		case strings.HasSuffix(bp, ".sql"):
			if reSQLAlter.MatchString(diff) || reSQLDropCol.MatchString(diff) ||
				reSQLAddNotNull.MatchString(diff) || reSQLDropTable.MatchString(diff) ||
				reSQLCreateIndex.MatchString(diff) {
				return true, "SQL DDL pattern in .sql"
			}
		case strings.HasSuffix(bp, ".schema.ts"), strings.HasSuffix(bp, ".types.ts"):
			if reExportType.MatchString(diff) {
				return true, "exported TypeScript type/interface in schema/types file"
			}
		case strings.HasSuffix(bp, "schema.graphql"), strings.HasSuffix(bp, ".graphql"):
			if reGraphQLType.MatchString(diff) {
				return true, "GraphQL type/schema change"
			}
		}
	}
	if reSQLAlter.MatchString(diff) || reSQLDropTable.MatchString(diff) {
		return true, "SQL ALTER/DROP pattern in diff"
	}
	return false, ""
}

func matchAPI(diff string, files []string) (bool, string) {
	for _, p := range files {
		bp := strings.ToLower(filepath.ToSlash(p))
		switch {
		case strings.Contains(bp, "openapi"), strings.HasSuffix(bp, "swagger.json"):
			if reOpenAPIPaths.MatchString(diff) {
				return true, "OpenAPI paths section change"
			}
		case strings.HasSuffix(bp, ".proto"):
			if reProtoService.MatchString(diff) || reProtoRPC.MatchString(diff) {
				return true, "Protocol buffer service/rpc change"
			}
		case strings.HasSuffix(bp, ".ts"), strings.HasSuffix(bp, ".tsx"), strings.HasSuffix(bp, ".js"):
			if strings.Contains(bp, "trpc") || strings.Contains(bp, "router") {
				if reTRPCProcedure.MatchString(diff) {
					return true, "tRPC procedure change"
				}
			}
			if reExpressRoute.MatchString(diff) {
				return true, "Express route registration change"
			}
			if reFastifyRoute.MatchString(diff) {
				return true, "Fastify route registration change"
			}
		}
	}
	if reGoHandleFunc.MatchString(diff) {
		return true, "Go http.HandleFunc change"
	}
	if reExpressRoute.MatchString(diff) || reFastifyRoute.MatchString(diff) {
		return true, "HTTP route handler change in diff"
	}
	return false, ""
}

func matchConfig(diff string, files []string) (bool, string) {
	for _, p := range files {
		bp := strings.ToLower(filepath.ToSlash(p))
		switch {
		case strings.HasSuffix(bp, ".env.example"), strings.HasSuffix(bp, ".env.sample"):
			if envExampleChange(diff) {
				return true, ".env.example key add/remove/change"
			}
		case strings.Contains(bp, "docker-compose"), strings.HasSuffix(bp, "compose.yaml"), strings.HasSuffix(bp, "compose.yml"):
			if dockerComposeBreaking(diff) {
				return true, "docker compose port/env surface change"
			}
		case filepath.Base(bp) == "package.json":
			if packageJSONMajorBump(diff) {
				return true, "package.json semver major bump"
			}
		case filepath.Base(bp) == "go.mod":
			if goModMajorBump(diff) {
				return true, "go.mod require major bump"
			}
		case strings.HasSuffix(bp, "requirements.txt"):
			if requirementsMajorBump(diff) {
				return true, "requirements.txt major version bump"
			}
		}
	}
	return false, ""
}

func envExampleChange(diff string) bool {
	if !reEnvKeyLine.MatchString(diff) {
		return false
	}
	return strings.Contains(diff, "\n+") || strings.Contains(diff, "\n-")
}

func dockerComposeBreaking(diff string) bool {
	if strings.Contains(diff, "ports:") && (strings.Contains(diff, "\n+") || strings.Contains(diff, "\n-")) {
		return reDockerPort.MatchString(diff)
	}
	return strings.Contains(diff, "environment:") && strings.Contains(diff, "\n+")
}

func packageJSONMajorBump(diff string) bool {
	// Pair same dependency key on - and + lines; major version increased.
	majors := map[string]map[string]int{} // dep -> { "-" / "+" -> major }
	for _, line := range strings.Split(diff, "\n") {
		m := rePkgLine.FindStringSubmatch(line)
		if len(m) < 4 {
			continue
		}
		sign, dep, majStr := m[1], m[2], m[3]
		maj, err := strconv.Atoi(majStr)
		if err != nil {
			continue
		}
		if majors[dep] == nil {
			majors[dep] = map[string]int{}
		}
		majors[dep][sign] = maj
	}
	for _, mm := range majors {
		if lo, ok1 := mm["-"]; ok1 {
			if hi, ok2 := mm["+"]; ok2 && hi > lo {
				return true
			}
		}
	}
	return false
}

func goModBump(diff string) bool {
	// Track module -> major per sign
	type ver struct{ maj int }
	pairs := map[string]map[string]int{} // mod -> sign -> major
	for _, line := range strings.Split(diff, "\n") {
		m := reGoModReq.FindStringSubmatch(line)
		if len(m) < 4 {
			continue
		}
		sign, mod, majStr := m[1], m[2], m[3]
		maj, err := strconv.Atoi(majStr)
		if err != nil {
			continue
		}
		if pairs[mod] == nil {
			pairs[mod] = map[string]int{}
		}
		pairs[mod][sign] = maj
	}
	for _, mm := range pairs {
		if a, ok1 := mm["-"]; ok1 {
			if b, ok2 := mm["+"]; ok2 && b > a {
				return true
			}
		}
	}
	return false
}

func goModMajorBump(diff string) bool {
	return goModBump(diff)
}

var reReqLine = regexp.MustCompile(`(?m)^([+-])([A-Za-z0-9_.\-]+)\s*[=<>!]+\s*([0-9]+)\.`)

func requirementsMajorBump(diff string) bool {
	vers := map[string]map[string]int{}
	for _, line := range strings.Split(diff, "\n") {
		m := reReqLine.FindStringSubmatch(line)
		if len(m) < 4 {
			continue
		}
		sign, pkg, majStr := m[1], m[2], m[3]
		maj, err := strconv.Atoi(majStr)
		if err != nil {
			continue
		}
		if vers[pkg] == nil {
			vers[pkg] = map[string]int{}
		}
		vers[pkg][sign] = maj
	}
	for _, mm := range vers {
		if a, ok1 := mm["-"]; ok1 {
			if b, ok2 := mm["+"]; ok2 && b > a {
				return true
			}
		}
	}
	return false
}
