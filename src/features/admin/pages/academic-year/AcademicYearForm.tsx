import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Field, FormError } from "@/components/emimood/molecules/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { applyServerErrors } from "@/lib/errors";
import type { AcademicYear } from "../../api/types";
import { useAccademicYearMutations } from "../../hooks/useAccademicYearMutations";
import { accademicYearSchema, type AccademicYearValues } from "./schema";

type AcademicYearFormProps = { academicYear: AcademicYear | undefined; onDone: () => void };

export function AcademicYearForm({ academicYear, onDone }: AcademicYearFormProps) {
  const { create, update } = useAccademicYearMutations();
  const editing = !!academicYear;
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<AccademicYearValues>({
    resolver: zodResolver(accademicYearSchema),
    defaultValues: {
      name: academicYear?.name ?? "",
      start_date: academicYear?.start_date ?? "",
      end_date: academicYear?.end_date ?? "",
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      if (academicYear) {
        await update.mutateAsync({
          id: academicYear.id,
          body: { name: values.name, start_date: values.start_date, end_date: values.end_date },
        });
      } else {
        await create.mutateAsync({
          name: values.name,
          start_date: values.start_date,
          end_date: values.end_date,
        });
      }
      onDone();
    } catch (error) {
      applyServerErrors(error, setError, ["name", "start_date", "end_date"]);
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <FormError message={errors.root?.message} />
      <Field id="year-name" label="Nom de l’année" error={errors.name?.message}>
        <Input
          id="year-name"
          placeholder="Ex. : 2026-2027"
          autoCapitalize="off"
          aria-invalid={!!errors.name}
          {...register("name")}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="year-start" label="Date de début" error={errors.start_date?.message}>
          <Input
            id="year-start"
            type="date"
            aria-invalid={!!errors.start_date}
            {...register("start_date")}
          />
        </Field>

        <Field id="year-end" label="Date de fin" error={errors.end_date?.message}>
          <Input
            id="year-end"
            type="date"
            aria-invalid={!!errors.end_date}
            {...register("end_date")}
          />
        </Field>
      </div>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>
          Annuler
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? "Enregistrement…"
            : editing
              ? "Enregistrer les modifications"
              : "Créer l’année"}
        </Button>
      </div>
    </form>
  );
}
