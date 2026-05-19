"use client";

import {
  Html5QrcodeScanner,
  Html5QrcodeScanType,
  Html5QrcodeSupportedFormats,
} from "html5-qrcode";
import { useEffect } from "react";

// Wraps Html5QrcodeScanner — the library's "easy mode" that renders its own
// camera-permission UI and viewfinder into a target div. We just need to
// give it a div with a known id and hand back decoded strings.
//
// This module is imported via `next/dynamic` with `ssr: false` from the
// parent step. That keeps html5-qrcode (and its DOM-only globals) out of
// the server bundle and out of the main client chunk until the user
// actually opens the "Scan QR" tab.

interface Props {
  onScan: (decodedText: string) => void;
}

export default function QrScanner({ onScan }: Props) {
  useEffect(() => {
    const scanner = new Html5QrcodeScanner(
      "qr-reader",
      {
        fps: 10,
        qrbox: { width: 240, height: 240 },
        supportedScanTypes: [Html5QrcodeScanType.SCAN_TYPE_CAMERA],
        formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
        rememberLastUsedCamera: true,
      },
      // verbose
      false,
    );

    scanner.render(
      (decodedText) => onScan(decodedText),
      // Per-frame "couldn't decode" callback. Fires very often when the
      // camera is looking at anything that's not a QR — silenced.
      () => undefined,
    );

    return () => {
      // Double-clear can throw inside the lib; swallow so React doesn't
      // surface it as an unhandled rejection during dev re-mounts.
      scanner.clear().catch(() => undefined);
    };
  }, [onScan]);

  return <div id="qr-reader" className="overflow-hidden rounded-lg border" />;
}
