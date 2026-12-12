import type { ComponentProps } from "react";
import type { MDXComponents } from "mdx/types";
import Link from "next/link";
import { DocCode } from "./components/docs/doc-code";

function DocLink({ href, ...props }: ComponentProps<"a">) {
  if (href?.startsWith("/") && !href.startsWith("//")) {
    return <Link href={href} {...props} />;
  }
  return <a href={href} {...props} />;
}

const components = { a: DocLink, pre: DocCode } satisfies MDXComponents;

export function useMDXComponents(): MDXComponents {
  return components;
}
