import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md py-20 text-center">
      <p className="eyebrow">404</p>
      <h1 className="headline mt-1 text-3xl">This page isn&apos;t in the news.</h1>
      <p className="mt-2 text-sm text-muted">The link may be broken, or the story may have been archived.</p>
      <Link href="/" className="btn-primary mt-6 inline-flex">Back to the front page</Link>
    </div>
  );
}
