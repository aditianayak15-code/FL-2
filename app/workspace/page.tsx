import type { Metadata } from "next";
import Workspace from "@/components/Workspace";

export const metadata: Metadata = {
  title: "Review the message — Alignify",
};

export default function WorkspacePage() {
  return <Workspace />;
}
