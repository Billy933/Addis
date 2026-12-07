import { type CmsBlock, cmsImageUrl, cmsUrl } from '@hex-support/contracts';
import { createElement } from 'react';
export function ContentBlocks({ blocks }: { blocks: CmsBlock[] }) {
  return (
    <div className="cms-prose">
      {blocks.map((block) => {
        if (block.type === 'heading')
          return createElement(block.level, { key: block.id }, block.text);
        if (block.type === 'image')
          return block.url && cmsImageUrl.safeParse(block.url).success ? (
            <img
              key={block.id}
              src={block.url}
              alt={block.alt}
              loading="lazy"
            />
          ) : null;
        if (block.type === 'list')
          return (
            <ul key={block.id}>
              {block.text
                .split('\n')
                .filter(Boolean)
                .map((line, index) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: Plain list text has no component state; repeated lines are valid.
                  <li key={`${block.id}-${index}`}>{line}</li>
                ))}
            </ul>
          );
        if (block.type === 'quote')
          return <blockquote key={block.id}>{block.text}</blockquote>;
        if (block.type === 'button')
          return block.url && cmsUrl.safeParse(block.url).success ? (
            <a
              key={block.id}
              href={block.url}
              className="marketing-button marketing-button-primary"
            >
              {block.text}
            </a>
          ) : (
            <p key={block.id}>{block.text}</p>
          );
        return <p key={block.id}>{block.text}</p>;
      })}
    </div>
  );
}
