import { gsap } from 'gsap'
import { Flip } from 'gsap/Flip'
import { CustomEase } from 'gsap/CustomEase'

gsap.registerPlugin(Flip, CustomEase)

// Fast attack, long soft settle: used for anything that should "land".
CustomEase.create('land', 'M0,0 C0.12,0.72 0.22,0.98 0.42,1.01 0.62,1.03 0.8,1 1,1')
// Wheel/reel spin-down: quick start, very long tail so the last slices crawl past the pointer.
CustomEase.create('spinDown', 'M0,0 C0.08,0.5 0.22,0.86 0.45,0.96 0.68,1.005 0.84,1 1,1')

export const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

if (prefersReducedMotion()) gsap.globalTimeline.timeScale(3)

export { gsap, Flip }
