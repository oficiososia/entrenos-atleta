/**
 * La VERSIÓN de la app: el sha corto del commit desplegado (Vercel), o la que
 * fije `APP_VERSION` al construir. La calcula `next.config.ts` y la incrusta
 * como `NEXT_PUBLIC_APP_VERSION`. Va dentro del service worker (`./service-worker.ts`):
 * que cambie en cada despliegue es lo que hace que el navegador vea un SW
 * nuevo y la app se actualice sola. Se enseña, discreta, en `/ajustes`.
 */
export const VERSION_APP: string = process.env.NEXT_PUBLIC_APP_VERSION || "dev";
