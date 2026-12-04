import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
      <p className="t-large">Not found</p>
      <p className="t-body c2 mt-2 max-w-[40ch]">This page doesn’t exist, or you don’t have access to it.</p>
      <Link href="/grievances" className="btn btn-primary mt-6">Go to grievances</Link>
    </main>
  );
}
