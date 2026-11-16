"use client";

// Charge le pixel Meta de Smart TRAVEL sur toutes les pages et compte une vue à chaque changement de page.
import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { PIXEL_META, evenementPixel } from "@/lib/travel/pixel";

export function PixelMeta() {
  const chemin = usePathname();
  const premier = useRef(true);
  useEffect(() => {
    // La première vue est envoyée par le code du pixel lui-même ; ensuite, une vue par page ouverte.
    if (premier.current) {
      premier.current = false;
      return;
    }
    evenementPixel("PageView");
  }, [chemin]);
  return (
    <Script id="pixel-meta-smart-travel" strategy="afterInteractive">
      {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('init','${PIXEL_META}');fbq('trackSingle','${PIXEL_META}','PageView');`}
    </Script>
  );
}
