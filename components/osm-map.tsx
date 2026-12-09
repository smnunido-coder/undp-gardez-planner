"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap } from "leaflet";

export type MapPin = {
  id: string;
  lat: number;
  lng: number;
  title: string;
  detail: string;
  lines: string[];
  color: string;
  kind: "project" | "tag" | "site";
  symbol?: "infrastructure" | "livelihood" | "solar";
  href?: string;
};

function siteGlyph(symbol: "infrastructure" | "livelihood" | "solar"): string {
  if (symbol === "solar") {
    return `<svg width="11" height="11" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="#d97706"/><g stroke="#d97706" stroke-width="2" stroke-linecap="round"><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"/></g></svg>`;
  }
  if (symbol === "livelihood") {
    return `<svg width="11" height="11" viewBox="0 0 24 24" aria-hidden="true"><path fill="#0f7b4c" d="M12 21c-4 0-7-2-7-5 3 0 5-2 7-6 2 4 4 6 7 6 0 3-3 5-7 5z"/><path stroke="#0f7b4c" stroke-width="2" stroke-linecap="round" d="M12 10V3"/><path fill="#0468b1" d="M4 14h16v2H4zM6 16h4v3H6zm8 0h4v3h-4z"/></svg>`;
  }
  return `<svg width="11" height="11" viewBox="0 0 24 24" aria-hidden="true"><path fill="#003865" d="M3 19h18v2H3zM4 15h3v4H4zm6.5 0h3v4h-3zm6.5 0h3v4h-3zM2 9h20v4H2zM7 5h3v4H7zm7 0h3v4h-3z"/></svg>`;
}

function popupHtml(pin: MapPin): string {
  const escape = (value: string) =>
    value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] ?? character);
  const body = pin.lines.map((line) => `<p style="margin:4px 0">${escape(line)}</p>`).join("");
  const link = pin.href ? `<p style="margin:6px 0 0"><a href="${escape(pin.href)}">Open this site</a></p>` : "";
  const directions = `<p style="margin:6px 0 0"><a href="https://www.openstreetmap.org/directions?to=${pin.lat}%2C${pin.lng}" target="_blank" rel="noopener">Directions</a></p>`;
  return `<div style="font:14px/1.4 sans-serif;color:#1c2834"><strong>${escape(pin.title)}</strong>${pin.detail ? `<div style="color:#5c6b7a">${escape(pin.detail)}</div>` : ""}${body}${link}${directions}</div>`;
}

export function OsmMap({
  pins,
  focus,
  tagging,
  expanded,
  onProject,
  onTag,
  onPlace,
}: {
  pins: MapPin[];
  focus: { lat: number; lng: number; zoom: number } | null;
  tagging: boolean;
  expanded: boolean;
  onProject: (id: string) => void;
  onTag: (id: string) => void;
  onPlace: (lat: number, lng: number) => void;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const [ready, setReady] = useState(false);
  const handlers = useRef({ onProject, onTag, onPlace, tagging });
  handlers.current = { onProject, onTag, onPlace, tagging };

  useEffect(() => {
    const node = holder.current;
    if (!node) return;
    let cancelled = false;
    let map: LeafletMap | null = null;
    void (async () => {
      const leaflet = await import("leaflet");
      await import("leaflet/dist/leaflet.css");
      if (cancelled) return;
      map = leaflet.map(node, { zoomControl: true, attributionControl: true }).setView([33.6, 69.23], 7);
      leaflet
        .tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 18,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        })
        .addTo(map);
      map.on("click", (event) => {
        if (!handlers.current.tagging) return;
        handlers.current.onPlace(event.latlng.lat, event.latlng.lng);
      });
      mapRef.current = map;
      map.invalidateSize();
      setReady(true);
    })();
    return () => {
      cancelled = true;
      map?.remove();
      mapRef.current = null;
      setReady(false);
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    let cancelled = false;
    const layers: { remove: () => void }[] = [];
    void (async () => {
      const leaflet = await import("leaflet");
      if (cancelled) return;
      for (const pin of pins) {
        const symbol = pin.kind === "site" ? pin.symbol : undefined;
        const icon = leaflet.divIcon({
          className: "gardez-pin",
          html: symbol
            ? `<span style="display:flex;align-items:center;justify-content:center;width:18px;height:18px;background:#fff;border-radius:4px;box-shadow:0 1px 2px rgba(0,0,0,.45)">${siteGlyph(symbol)}</span>`
            : `<span style="display:flex;align-items:center;justify-content:center;width:36px;height:36px"><span style="display:block;width:${pin.kind === "project" ? 18 : 12}px;height:${pin.kind === "project" ? 18 : 12}px;border-radius:${pin.kind === "project" ? "50%" : "2px"};background:${pin.color};border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.5)"></span></span>`,
          iconSize: symbol ? [18, 18] : [36, 36],
          iconAnchor: symbol ? [9, 9] : [18, 18],
        });
        const marker = leaflet.marker([pin.lat, pin.lng], { icon, title: pin.title, riseOnHover: true }).addTo(map);
        marker.bindPopup(popupHtml(pin), { maxWidth: 280, autoPan: true });
        marker.on("click", () => {
          marker.openPopup();
          if (pin.kind === "project") handlers.current.onProject(pin.id);
          else if (pin.kind === "tag") handlers.current.onTag(pin.id);
        });
        layers.push(marker);
      }
    })();
    return () => {
      cancelled = true;
      for (const layer of layers) layer.remove();
    };
  }, [pins, ready]);

  useEffect(() => {
    if (!focus || !ready) return;
    mapRef.current?.flyTo([focus.lat, focus.lng], focus.zoom, { duration: 0.6 });
  }, [focus, ready]);

  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => mapRef.current?.invalidateSize(), 50);
    return () => window.clearTimeout(timer);
  }, [expanded, ready]);

  return (
    <>
      <style>{".gardez-pin{background:transparent;border:0}"}</style>
      <div ref={holder} className={`h-full w-full ${tagging ? "cursor-crosshair" : ""}`} />
    </>
  );
}
