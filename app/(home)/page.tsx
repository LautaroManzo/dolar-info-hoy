import { Suspense } from "react";
import { getAllDolarData } from "@/app/services/getAllDolarData";
import { Cards } from "@/app/dolar/components/cards";
import { Metadata } from "next";
import type { DolarCardData } from "@/app/types/dolar";
import Description from "@/app/dolar/components/description";
import EvolucionDolar from "@/app/dolar/components/evolucion-dolar-lazy";
import { ChartSkeleton } from "@/app/components/skeletons";
import Noticias from "@/app/noticia/components/Noticias";
import PreguntasFrecuentes from "@/app/components/preguntas-frecuentes";
import SobreNosotros from "@/app/components/sobre-nosotros";
import Contacto from "@/app/components/contacto";
import { AutoRefresh } from "@/app/components/auto-refresh";
import OtrasMonedas from "@/app/components/otras-monedas";
import StaleBanner from "@/app/components/stale-banner";
import AnimateOnScroll from "@/app/components/animate-on-scroll";

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  try {
    const { data: dataForCards } = await getAllDolarData();

    const bluePrice = dataForCards.blue?.sell || '---';
    const oficialPrice = dataForCards.oficial?.sell || '---';
    const mepPrice = dataForCards.mep?.sell || '---';
    const cclPrice = dataForCards.ccl?.sell || '---';

    return {
      title: { absolute: `Dólar Blue Hoy $${bluePrice} | Cotización en tiempo real` },
      description: `Dólar Blue: $${bluePrice} | Oficial: $${oficialPrice} | MEP: $${mepPrice} | CCL: $${cclPrice}. Cotizaciones actualizadas en tiempo real. Brecha cambiaria y variaciones diarias.`,
      alternates: { canonical: 'https://dolarinfohoy.com.ar' },
      openGraph: {
        title: `Dólar Blue Hoy $${bluePrice} | Cotización en tiempo real`,
        description: `Blue: $${bluePrice} | Oficial: $${oficialPrice} | MEP: $${mepPrice} | CCL: $${cclPrice}. Cotizaciones actualizadas al minuto.`,
        type: "website",
        locale: "es_AR",
        url: "https://dolarinfohoy.com.ar",
        siteName: "DolarInfoHoy",
        images: [{
          url: "/opengraph-image",
          width: 1200,
          height: 630,
          alt: `Dólar Blue Hoy $${bluePrice} - Cotización en Argentina`
        }]
      },
      twitter: {
        card: "summary_large_image",
        title: `Dólar Blue $${bluePrice} | Oficial $${oficialPrice} | Tiempo real`,
        description: `Blue: $${bluePrice} | MEP: $${mepPrice} | CCL: $${cclPrice}. Cotizaciones actualizadas en tiempo real.`,
        images: ["/opengraph-image"]
      }
    };
  } catch (err) {
    console.error('[generateMetadata] Error al obtener cotizaciones:', err);
    return {
      title: { absolute: `Dólar hoy en Argentina | Cotización en tiempo real` },
      description: `Consultá el precio del Dólar Blue, Oficial, MEP y CCL. Brecha cambiaria y variaciones diarias en Argentina.`,
      alternates: { canonical: 'https://dolarinfohoy.com.ar' },
    };
  }
}

export default async function Page() {
  let dataForCards: Record<string, DolarCardData> = {};
  let hasFetchError = false;
  let isStale = false;
  let staleAt: string | undefined;

  try {
    const result = await getAllDolarData();
    dataForCards = result.data;
    isStale = result.isStale;
    staleAt = result.staleAt;
  } catch (err) {
    console.error('[Page] Error al obtener cotizaciones:', err);
    hasFetchError = true;
  }

  const fechaActualizacion =
    Object.values(dataForCards)[0]?.fechaActualizacion ?? new Date().toISOString();

  const quotesJsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "name": "Cotizaciones del Dólar en Argentina",
    "description": "Precios actualizados del dólar blue, oficial, MEP y CCL en tiempo real.",
    "url": "https://dolarinfohoy.com.ar",
    "image": "https://dolarinfohoy.com.ar/opengraph-image",
    "dateModified": fechaActualizacion,
    "inLanguage": "es-AR",
    "itemListElement": (
      [
        { key: 'blue',    pos: 1, name: 'Dólar Blue',    desc: 'Cotización del mercado paralelo e informal.' },
        { key: 'oficial', pos: 2, name: 'Dólar Oficial', desc: 'Valor de referencia determinado por el Banco Central.' },
        { key: 'mep',     pos: 3, name: 'Dólar MEP',     desc: 'Compra legal de dólares mediante bonos nacionales.' },
        { key: 'ccl',     pos: 4, name: 'Dólar CCL',     desc: 'Cambio de pesos por dólares en el exterior vía bonos.' },
        { key: 'tarjeta', pos: 5, name: 'Dólar Tarjeta', desc: 'Precio para consumos y servicios en moneda extranjera.' },
        { key: 'cripto',  pos: 6, name: 'Dólar Cripto',  desc: 'Cotización de monedas digitales como el USDT o USDC.' },
      ] as const
    ).flatMap(({ key, pos, name, desc }) => {
      const d = dataForCards[key];
      if (!d) return [];
      return [{
        "@type": "ListItem",
        "position": pos,
        "item": {
          "@type": "ExchangeRateSpecification",
          "name": name,
          "description": desc,
          "currency": "ARS",
          "currentExchangeRate": {
            "@type": "UnitPriceSpecification",
            "price": d.sell,
            "priceCurrency": "ARS",
            "unitText": "1 USD",
          },
        },
      }];
    }),
  };

  return (
    <>
      <AutoRefresh />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(quotesJsonLd).replace(/</g, '\\u003c') }}
      />
      <Description dataForCards={dataForCards} />

      <div className="max-w-7xl mx-auto px-4 py-12">
        {isStale && (
          <div className="max-w-6xl mx-auto mb-6">
            <StaleBanner staleAt={staleAt} />
          </div>
        )}
        <section className="flex justify-center w-full" aria-label="Cotizaciones principales del dólar">
          {hasFetchError ? (
            <div className="w-full max-w-6xl mx-auto my-4">
              <div
                className="w-full bg-amber-50 border border-amber-300 text-amber-800 px-5 py-4 rounded-xl"
                role="alert"
              >
                No se pudieron cargar las cotizaciones en este momento. Por favor, intentá nuevamente en unos minutos.
              </div>
            </div>
          ) : (
            <Cards data={dataForCards} />
          )}
        </section>
      </div>

      <OtrasMonedas />
      <AnimateOnScroll direction="up" delay={0.1}>
        <Suspense fallback={<div className="w-full px-4 py-8"><div className="max-w-6xl mx-auto"><ChartSkeleton height="h-[260px] sm:h-[380px]" /></div></div>}>
          <EvolucionDolar />
        </Suspense>
      </AnimateOnScroll>
      <Noticias />
      <AnimateOnScroll direction="up" delay={0.1}>
        <PreguntasFrecuentes />
      </AnimateOnScroll>
      <AnimateOnScroll direction="up" delay={0.15}>
        <SobreNosotros />
      </AnimateOnScroll>
      <AnimateOnScroll direction="down" delay={0.1} bounce={0.4}>
        <Contacto />
      </AnimateOnScroll>
    </>
  );
}
