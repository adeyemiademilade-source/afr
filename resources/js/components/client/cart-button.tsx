import { Link } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { ShoppingCart } from 'lucide-react';
import { getCartCount, onCartChange } from '@/lib/cart';

/**
 * Cart shortcut for the client portal header, sitting beside the
 * notification bell (see app-sidebar-header.tsx). Same look as the bell.
 * The count comes from the session cart (lib/cart.js), which hydrates from
 * the shared `cart` prop on every page, so it stays correct across
 * navigation and updates the moment something is added or removed.
 */
export function ClientCartButton() {
    const [count, setCount] = useState(0);

    useEffect(() => {
        const sync = () => setCount(getCartCount());
        sync();
        return onCartChange(sync);
    }, []);

    return (
        <Link
            href="/cart"
            aria-label={count > 0 ? `Cart, ${count} item${count === 1 ? '' : 's'}` : 'Cart'}
            className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#0A1F1C]/10 bg-white text-[#0A1F1C]/50 transition-colors hover:border-[#373461]/25 hover:text-[#373461]"
        >
            <ShoppingCart size={16} />
            {count > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#C9A227] px-1 text-[9px] font-bold text-[#18172b]">
                    {count > 9 ? '9+' : count}
                </span>
            )}
        </Link>
    );
}