import type { MDXComponents } from "mdx/types";
import { compileMDX, type MDXRemoteProps } from "next-mdx-remote/rsc";
import {
  mdxToMarkdown,
  rehypeDrawableTags,
  rehypeReadableTags,
  remarkNoIndentedCode,
  repairMdx,
} from "@/lib/brokenMdx";

type Props = {
  source: string;
  components: MDXComponents;
  options: MDXRemoteProps["options"];
  /** Where the article comes from. Only used in the log. */
  file: string;
};

/**
 * MDXRemote from next-mdx-remote, for articles that may have mistakes. MDX is strict: one wrong character
 * in a file, and the whole page fails. So when an article doesn't compile, fix the usual slips and try
 * again. If that isn't enough, read it as plain Markdown, which takes any text. The reader always gets the
 * article, in their own language.
 */
export async function MDXRemote({ source, file, components, options: given }: Props) {
  const mdxOptions = {
    ...given?.mdxOptions,
    rehypePlugins: [...(given?.mdxOptions?.rehypePlugins ?? []), rehypeDrawableTags],
  };
  const options = { ...given, mdxOptions };
  try {
    return await render({ source, components, options });
  } catch (error) {
    const reason = String((error as Error)?.message ?? error)
      .replace(/^\[next-mdx-remote\].*\n/, "")
      .split("\n")[0];
    console.error(`[article] ${file} has a mistake, please correct the file: ${reason}`);
  }

  const repaired = repairMdx(source);
  if (repaired !== source) {
    try {
      return await render({ source: repaired, components, options });
    } catch {
      // Something else is wrong as well.
    }
  }

  return render({
    source: mdxToMarkdown(repaired),
    // HTML has no capital letters in tag names, so <FaqGlance> arrives as faqglance.
    components: Object.fromEntries(
      Object.entries(components).flatMap(([name, component]) => [
        [name, component],
        [name.toLowerCase(), component],
      ]),
    ),
    options: {
      ...options,
      mdxOptions: {
        ...mdxOptions,
        format: "md",
        remarkPlugins: [...(mdxOptions.remarkPlugins ?? []), remarkNoIndentedCode],
        rehypePlugins: [...mdxOptions.rehypePlugins, rehypeReadableTags],
      },
    },
  });
}

async function render(input: MDXRemoteProps) {
  const { content } = await compileMDX(input);
  // Run the article here and not later: a tag that nobody knows fails only now.
  return (content.type as (props: unknown) => React.ReactElement)(content.props);
}
