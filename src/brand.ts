// Brand colours per route, resolved by CSS so they follow light and dark view.
export const routeInk = (id: string) => `var(--route-${id.replace('-', '')}, var(--route-other))`
