import { PageHeader } from "@/components/emimood/molecules/PageHeader";
import { NeedUniversity } from "../../components/NeedUniversity";
import { useActiveUniversity } from "../../hooks/useActiveUniversity";
import { ClassesTab } from "../university-detail/ClassesTab";

export function AdminClassesPage() {
  const { universityId } = useActiveUniversity();

  return (
    <>
      <PageHeader
        title="Classes et codes d’invitation"
        description="Gérez les classes de chaque université, leurs matières et leurs codes d’invitation."
      />
      {universityId ? (
        <ClassesTab universityId={universityId} />
      ) : (
        <NeedUniversity action="gérer ses classes et codes d’invitation" />
      )}
    </>
  );
}
