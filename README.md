# Portfolio Website

Portfolio of Rishi Akkala, AI/ML engineer and researcher. One set of 3D blocks is rebuilt into every scene on the page, from the name at the top to a picture for each project.

## Tech stack

- Next.js 15 (App Router), React 19 and TypeScript
- three.js for the block scenes, loaded after the page is readable
- Plain CSS in `app/globals.css`
- Anybody and Hanken Grotesk, through `next/font`

`three` is pinned to `0.147.0`. Later versions change color output, light units and instanced buffer updates, so `lib/blocks.js` needs work before upgrading.

## Getting started

Requires Node.js 18.18 or later.

```bash
npm install
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000). For production, run `npm run build` and `npm start`.

## Project structure

```
app/          Layout, page, icon and all styles
components/   One component per section; Portfolio.tsx holds the page state
data/         portfolio-data.ts, all of the main content
lib/          blocks.js (3D engine and scenes) and motion.ts (scroll, pointer, type)
```

## Changing content

Edit `data/portfolio-data.ts`. Each principle, role and project names a `scene`, which must be one of the scenes defined in `lib/blocks.js`. Section headings and short intro lines are in the section's component. Colors are variables at the top of `app/globals.css`; block colors are in `lib/blocks.js`.

## Accessibility

- Follows `prefers-reduced-motion`
- All text and links work without WebGL
- Semantic sections, visible keyboard focus and labels for every scene

## Author

**Built by [rishiakkala](https://portfolio1-phi-smoky.vercel.app/)**
