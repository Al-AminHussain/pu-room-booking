/** Light scroll-reveal: elements with .reveal fade and slide in when they
 *  enter the viewport. Safe by default — elements are only hidden after JS
 *  adds the .js class to <html>, so content is never hidden when JS is off
 *  or fails. A small stagger is applied per parent group (max 3 steps).
 *  Reduced-motion users get no reveal at all (handled in CSS). */
let started = false

export function initReveal(): () => void {
  if (started) return () => {}
  started = true
  document.documentElement.classList.add('js')
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return () => {}
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in-view')
          io.unobserve(entry.target)
        }
      }
    },
    { threshold: 0.12, rootMargin: '0px 0px -8% 0px' },
  )
  const observe = (el: Element) => {
    const parent = el.parentElement
    if (parent) {
      const siblings = [...parent.children].filter((c) =>
        c.classList.contains('reveal'),
      )
      const idx = siblings.indexOf(el)
      ;(el as HTMLElement).style.setProperty(
        '--reveal-delay',
        `${Math.min(Math.max(idx, 0), 2) * 80}ms`,
      )
    }
    io.observe(el)
  }
  document.querySelectorAll('.reveal:not(.in-view)').forEach(observe)
  const mo = new MutationObserver((mutations) => {
    for (const m of mutations) {
      m.addedNodes.forEach((node) => {
        if (!(node instanceof Element)) return
        if (node.classList.contains('reveal')) observe(node)
        node.querySelectorAll('.reveal:not(.in-view)').forEach(observe)
      })
    }
  })
  mo.observe(document.body, { childList: true, subtree: true })
  return () => {
    io.disconnect()
    mo.disconnect()
  }
}
