// Package stablejson mirrors backend/src/lib/stable-json.ts stableStringify for ingest HMAC.
package stablejson

import (
	"encoding/json"
	"fmt"
	"reflect"
	"sort"
)

// Stringify returns deterministic JSON: object keys sorted lexically at every level.
// Matches TypeScript stableStringify (null and non-object primitives use JSON.stringify).
func Stringify(value any) string {
	return stringify(reflect.ValueOf(value))
}

func stringify(v reflect.Value) string {
	if !v.IsValid() {
		return "null"
	}
	v = unwrapPtr(v)

	switch v.Kind() {
	case reflect.Invalid:
		return "null"
	case reflect.Bool:
		b, _ := json.Marshal(v.Bool())
		return string(b)
	case reflect.Int, reflect.Int8, reflect.Int16, reflect.Int32, reflect.Int64:
		return fmt.Sprintf("%d", v.Int())
	case reflect.Uint, reflect.Uint8, reflect.Uint16, reflect.Uint32, reflect.Uint64:
		return fmt.Sprintf("%d", v.Uint())
	case reflect.Float32, reflect.Float64:
		b, _ := json.Marshal(v.Float())
		return string(b)
	case reflect.String:
		b, _ := json.Marshal(v.String())
		return string(b)
	case reflect.Slice, reflect.Array:
		if v.Type().Elem().Kind() == reflect.Uint8 {
			// []byte — treat as base64 in json.Marshal; ingest uses []string etc.
			b, _ := json.Marshal(v.Interface())
			return string(b)
		}
		var parts []string
		for i := 0; i < v.Len(); i++ {
			parts = append(parts, stringify(v.Index(i)))
		}
		return "[" + joinComma(parts) + "]"
	case reflect.Map:
		if v.Type().Key().Kind() != reflect.String {
			b, _ := json.Marshal(v.Interface())
			return string(b)
		}
		keys := v.MapKeys()
		strKeys := make([]string, 0, len(keys))
		for _, k := range keys {
			strKeys = append(strKeys, k.String())
		}
		sort.Strings(strKeys)
		var parts []string
		for _, k := range strKeys {
			kv := v.MapIndex(reflect.ValueOf(k))
			ks, _ := json.Marshal(k)
			parts = append(parts, string(ks)+":"+stringify(kv))
		}
		return "{" + joinComma(parts) + "}"
	case reflect.Interface:
		if v.IsNil() {
			return "null"
		}
		return stringify(v.Elem())
	default:
		b, err := json.Marshal(v.Interface())
		if err != nil {
			return "null"
		}
		return string(b)
	}
}

func unwrapPtr(v reflect.Value) reflect.Value {
	for v.Kind() == reflect.Pointer {
		if v.IsNil() {
			return reflect.Value{}
		}
		v = v.Elem()
	}
	return v
}

func joinComma(parts []string) string {
	if len(parts) == 0 {
		return ""
	}
	s := parts[0]
	for i := 1; i < len(parts); i++ {
		s += "," + parts[i]
	}
	return s
}
