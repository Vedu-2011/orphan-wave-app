import type { Metadata } from "next";
import { Page } from "@/components/frame";

export const metadata: Metadata = { title: "Page not found | Orphan Wave" };
export default function NotFound() {
  return (
    <Page title="Page not found" art={5802} open={<p>There is nothing at this address. <a href="/">Find where a wave started</a> or <a href="/waves">pick one from the list</a>.</p>} />
  );
}
