// Lets TypeScript import audio, images and fonts as URLs (Vite serves them).
declare module "*.mp3" { const url: string; export default url; }
declare module "*.m4a" { const url: string; export default url; }
declare module "*.wav" { const url: string; export default url; }
declare module "*.png" { const url: string; export default url; }
declare module "*.jpg" { const url: string; export default url; }
declare module "*.svg" { const url: string; export default url; }
declare module "*.woff2" { const url: string; export default url; }
