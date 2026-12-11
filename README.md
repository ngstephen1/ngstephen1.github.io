# Steegle

Steegle is the personal portfolio of Nguyen Phan Nguyen, also known as Stephen.

This site presents my work across AI research, software engineering, data systems, creative technology, music, and storytelling. It is designed as a playful search-inspired portfolio that highlights my projects, work experience, life journey, and the kind of impact I want to build through AI.

## About Me

I am a Data Science student at Virginia Tech with interests spanning:

- AI engineering
- software engineering
- data science and analytics
- multimodal and agentic systems
- music, art, and creative technology

I enjoy building systems that connect research, product, and real-world use.

## Tech stack

<img src="https://cdn.jsdelivr.net/gh/devicons/devicon@v2.17.0/icons/javascript/javascript-original.svg" alt="JavaScript" width="36" height="36"> <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@v2.17.0/icons/react/react-original.svg" alt="React" width="36" height="36"> <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@v2.17.0/icons/nextjs/nextjs-original.svg" alt="Next.js" width="36" height="36"> <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@v2.17.0/icons/tailwindcss/tailwindcss-original.svg" alt="Tailwind CSS" width="36" height="36"> <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@v2.17.0/icons/framermotion/framermotion-original.svg" alt="Motion" width="36" height="36"> <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@v2.17.0/icons/threejs/threejs-original.svg" alt="Three.js" width="36" height="36"> <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@v2.17.0/icons/postcss/postcss-original.svg" alt="PostCSS" width="36" height="36"> <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@v2.17.0/icons/githubactions/githubactions-original.svg" alt="GitHub Actions" width="36" height="36"> <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@v2.17.0/icons/vercel/vercel-original.svg" alt="Vercel" width="36" height="36">

The portfolio uses JavaScript, React, and Next.js. Tailwind CSS and PostCSS style the pages. Motion animates the interface, React Three Fiber renders the Three.js studio, and the Web Audio API powers the playable instruments and mixer.

Next.js exports a static site to `out/`. GitHub Actions deploys it to GitHub Pages, and Vercel also publishes from `main`.

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Production Build

```bash
npm run build
```

## Deploy

Push to `main` to deploy:

- GitHub Pages: `https://ngstephen1.github.io`
- Vercel: `https://steegle.vercel.app`

```bash
git add .
git commit -m "update portfolio"
git push origin main
```

## Acknowledgments

Thank you, Rumeza.
