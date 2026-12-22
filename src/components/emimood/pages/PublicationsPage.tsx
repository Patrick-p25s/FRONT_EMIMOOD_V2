import { useQuery } from "@tanstack/react-query";
import { PublicationsPage as RealPublicationsPage } from "@/features/enseignant/components/PublicationPage";
import { api } from "@/lib/api/client";
import { isDemo, useAuth } from "@/lib/auth";

type MyClassSubjectsOut = {
  classe_id: string;
  classe_name: string;
  subjects: { subject_id: string; name: string }[];
};

export function PublicationsPage() {
  const { user } = useAuth();
  const myClass = useQuery({
    queryKey: ["student", "my-class-subjects"],
    enabled: !!user && user.role === "student" && !isDemo,
    queryFn: () => api<MyClassSubjectsOut>("/class-subjects/mine"),
  });

  const classes = myClass.data
    ? [{ id: myClass.data.classe_id, name: myClass.data.classe_name }]
    : [];
  const subjects = (myClass.data?.subjects ?? []).map((s) => ({
    id: s.subject_id,
    name: s.name,
  }));

  return (
    <div className="page">
      <RealPublicationsPage
        classes={classes}
        subjects={subjects}
        title="Publications"
        description="Les idées, projets, ressources et annonces qui font vivre votre campus."
      />
    </div>
  );
}
