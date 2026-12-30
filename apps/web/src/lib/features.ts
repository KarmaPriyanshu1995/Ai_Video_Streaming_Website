// The Ad Manager for small businesses belongs to phase two. Until then its page answers
// "not found" and nothing links to it. To open it, set NEXT_PUBLIC_AD_MANAGER=on and redeploy.
export const adManagerOpen = process.env.NEXT_PUBLIC_AD_MANAGER === 'on';
