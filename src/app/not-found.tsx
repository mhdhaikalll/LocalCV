import type { Metadata } from "next";
import Link from "next/link";
import { MessagePage } from "@/components/message/MessagePage";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <MessagePage
      title="There is nothing on this layer."
      actions={
        <>
          <Link href="/resume" className="rl-message-main lapis-press">
            Open the editor
          </Link>
          <Link href="/" className="rl-message-other lapis-press">
            Go to the front page
          </Link>
        </>
      }
    >
      <p>
        The address may be old or mistyped. Your resume is not affected: it is saved in your browser,
        and the editor will open it.
      </p>
    </MessagePage>
  );
}
