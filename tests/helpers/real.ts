import { readFileSync } from "node:fs";
import { openTrips, openU16 } from "../../src/engine/load";
import type { EventFile, NetworkFile } from "../../src/engine/messages";
import type { Settings } from "../../src/engine/types";

const file = (n: string) => new URL(`../../public/data/${n}`, import.meta.url);
const json = <T,>(n: string) => JSON.parse(readFileSync(file(n), "utf8")) as T;
const bytes = (n: string) => { const b = readFileSync(file(n)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; };
export const map = (n: string) => openU16(bytes(n));
export const trips = (node: number) => openTrips(bytes(`tt/${node}.bin.gz`));
export const settings = json<Settings>("settings.json"), events = json<EventFile[]>("events.json"), network = json<NetworkFile>("network.json");

