import type { Move } from '@fgmo/shared';
import { settings } from '../utils/settings';
import { useStore } from '../utils/store';

/** English names of the moves; the Spanish ones are in shared/src/move.ts and shared/src/fighters. */
const EN: Record<string, string> = {
  'Jab': 'Jab', 'Jab agachado': 'Crouching jab', 'Patada baja': 'Low kick', 'Agarre izquierdo': 'Left throw', 'Agarre derecho': 'Right throw', 'Ráfaga de Heat': 'Heat Burst', 'Arte de Furia': 'Rage Art', 'Esfera de ki': 'Ki sphere', 'Onda Nova': 'Nova Wave', 'Patada baja al levantarse': 'Low wake-up kick', 'Patada media al levantarse': 'Mid wake-up kick',
  'Uno-dos': 'One-two', 'Uno-dos-gancho': 'One-two-hook', 'Uno-dos-patada': 'One-two-kick', 'Directo': 'Straight', 'Directo y codo': 'Straight to elbow', 'Patada frontal': 'Front kick', 'Patada alta': 'High kick', 'Gancho al cuerpo': 'Body hook', 'Cuerpo y directo': 'Body to straight', 'Gancho ascendente': 'Uppercut', 'Rodillazo': 'Knee',
  'Golpe al cuerpo agachado': 'Ducking body blow', 'Barrida': 'Sweep', 'Martillo blindado': 'Armored hammer', 'Revés giratorio': 'Spinning backfist', 'Patada circular': 'Roundhouse', 'Directo cargado': 'Power straight', 'Patada con salto': 'Hopkick', 'Codo al levantarse': 'Rising elbow', 'Patada al levantarse': 'Rising kick', 'Gancho al levantarse': 'Rising uppercut',
  'Puño demoledor': 'Wrecking fist', 'Rodilla voladora': 'Flying knee', 'Gancho lateral': 'Sidestep hook', 'Golpe imparable': 'Unstoppable blow', 'Embestida': 'Shoulder charge', 'Agarre de comando': 'Command throw', 'Remate de Heat': 'Heat Smash',
  'Uno-dos-baja': 'One-two-low', 'Uno-dos-circular': 'One-two-roundhouse', 'Patada lateral': 'Side kick', 'Doble patada': 'Double kick', 'Patada alta rápida': 'Quick high kick', 'Alta y hacha': 'High to axe', 'Golpe al cuerpo': 'Body blow', 'Cuerpo y patada': 'Body to kick', 'Patada baja larga': 'Long low kick', 'Patada media': 'Middle kick', 'Barrida giratoria': 'Spinning sweep', 'Corte bajo': 'Low slice',
  'Gancho de talón': 'Hook kick', 'Codo blindado': 'Armored elbow', 'Lateral con paso': 'Stepping side kick', 'Hacha aérea': 'Aerial axe', 'Lateral al levantarse': 'Rising side kick', 'Patada voladora': 'Flying kick', 'Hacha con carrera': 'Running axe', 'Rodilla lateral': 'Sidestep knee', 'Giro imparable': 'Unstoppable spin', 'Doble palma': 'Double palm',
  'Uno-dos-martillo': 'One-two-hammer', 'Manotazo': 'Heavy slap', 'Pisotón': 'Stomp', 'Cuerpo y hombro': 'Body to shoulder', 'Zarpazo bajo': 'Low claw', 'Codazo blindado': 'Armored elbow strike', 'Abrazo del trol': 'Troll hug',
  'Uno-dos-giro': 'One-two-spin', 'Palma recta': 'Straight palm', 'Cuerpo y barrida': 'Body to sweep', 'Palma rastrera': 'Crawling palm', 'Palma fantasma': 'Ghost palm',
};
export function useMoveName(): (m: Move) => string {
  const { lang } = useStore(settings);
  return (m) => (lang === 'en' ? EN[m.name] ?? m.name : m.name);
}
export const translated = (name: string): boolean => name in EN;

const ARROWS: Record<string, string> = { f: '→', b: '←', u: '↑', d: '↓', df: '↘', db: '↙', uf: '↗', ub: '↖', ff: '→→', ws: 'WS', ss: 'SS' };
/** `df1,2` as it is shown: `↘1, 2`. */
export function notation(cmd: string): string {
  if (cmd === 'heat') return 'HEAT 2+3';
  return cmd.replace(/^(ff|ws|ss|uf|ub|df|db|[fbud])/, (d) => `${ARROWS[d]} `).replaceAll(',', ', ');
}
