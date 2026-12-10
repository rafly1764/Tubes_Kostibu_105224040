import KolomCatatan from "../../components/KolomCatatan";

// Template dipasang ulang (remount) setiap kali rute anak berganti.
export default function TemplateKos({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <KolomCatatan label="Catatan di Template" />
      </div>
      {children}
    </div>
  );
}
