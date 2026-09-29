export function generateStaticParams() {
  return [{ id: "INS-V2-NEW" }];
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
