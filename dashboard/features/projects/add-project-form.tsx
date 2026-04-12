"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api";

const schema = z.object({
  organizationId: z.string().uuid(),
  name: z.string().min(1).max(200),
  slug: z
    .string()
    .min(1)
    .max(200)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers, and single hyphens (e.g. payment-api)"),
  description: z.string().max(8000).optional(),
});

type Form = z.infer<typeof schema>;

type Org = { id: string; name: string; slug: string };

export function AddProjectForm({ organizations }: { organizations: Org[] }) {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setValue,
    watch,
  } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: {
      organizationId: organizations[0]?.id ?? "",
      name: "",
      slug: "",
      description: "",
    },
  });

  const name = watch("name");
  // Suggest slug from name when slug empty or user hasn't customized
  function slugify(s: string): string {
    return s
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 200);
  }

  async function onSubmit(data: Form) {
    const res = await apiFetch("/api/v1/projects", {
      method: "POST",
      body: JSON.stringify({
        organizationId: data.organizationId,
        name: data.name,
        slug: data.slug,
        description: data.description || undefined,
      }),
    });
    if (!res.ok) {
      const t = await res.text();
      alert(t || `HTTP ${res.status}`);
      return;
    }
    const json: unknown = await res.json();
    const id =
      typeof json === "object" &&
      json !== null &&
      "project" in json &&
      typeof (json as { project?: { id?: string } }).project?.id === "string"
        ? (json as { project: { id: string } }).project.id
        : null;
    router.push(id ? `/projects/${id}/memory` : "/projects");
    router.refresh();
  }

  if (organizations.length === 0) {
    return null;
  }

  return (
    <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900/50">
      <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">Add project</h2>
      <p className="mt-1 text-xs text-zinc-500">
        Available to organization admins and project managers (in that organization).
      </p>
      <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={handleSubmit(onSubmit)}>
        <div className="sm:col-span-2">
          <Label htmlFor="org">Organization</Label>
          <select
            id="org"
            className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-950"
            {...register("organizationId")}
          >
            {organizations.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name} ({o.slug})
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor="pname">Name</Label>
          <Input
            id="pname"
            {...register("name")}
            onBlur={() => {
              const slugVal = watch("slug");
              if (!slugVal && name) {
                setValue("slug", slugify(name), { shouldValidate: true });
              }
            }}
          />
          {errors.name ? <p className="mt-1 text-xs text-red-600">{errors.name.message}</p> : null}
        </div>
        <div>
          <Label htmlFor="pslug">Slug</Label>
          <Input id="pslug" placeholder="my-service" {...register("slug")} />
          {errors.slug ? <p className="mt-1 text-xs text-red-600">{errors.slug.message}</p> : null}
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="pdesc">Description (optional)</Label>
          <Input id="pdesc" {...register("description")} />
        </div>
        <div className="sm:col-span-2">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Creating…" : "Create project"}
          </Button>
        </div>
      </form>
    </div>
  );
}
