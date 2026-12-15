import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { apiFetch, formatCurrency } from '../lib/api.ts';
import { ProductCard } from '../components/ProductCard.tsx';
import type { Product } from '../types.ts';

interface ShopPageProps {
  initialCategorySlug?: string;
}

const SHOWCASE_SLUGS = {
  latest: ['tesamorelin', 'semax', 'ipamorelin', 'tb-500-bpc-157'],
  bestSelling: ['tirzepatide-30', 'tirzepatide-15', 'tirzepatide-20', 'tirzepatide-10'],
  topRated: ['tirzepatide-30', 'tirzepatide-15', 'tirzepatide-20'],
};

export function ShopPage({ initialCategorySlug }: ShopPageProps) {
  const { categories, settings, country, setCountry, currentPath, navigate } =
    useStore();

  const urlParams = new URLSearchParams(currentPath.split('?')[1] || '');
  const [search, setSearch] = useState(urlParams.get('search') || '');
  const [categorySlug, setCategorySlug] = useState(
    initialCategorySlug || urlParams.get('category') || ''
  );
  const [statusFilter, setStatusFilter] = useState(
    urlParams.get('status') || 'all'
  );
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sort, setSort] = useState(urlParams.get('sort') || 'default');
  const [page, setPage] = useState(1);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [showcaseMap, setShowcaseMap] = useState<Record<string, Product>>({});
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams(currentPath.split('?')[1] || '');
    if (initialCategorySlug) {
      setCategorySlug(initialCategorySlug);
    } else if (params.has('category')) {
      setCategorySlug(params.get('category') || '');
    } else {
      setCategorySlug('');
    }
    if (params.has('search')) {
      setSearch(params.get('search') || '');
    } else {
      setSearch('');
    }
    if (params.has('status')) {
      setStatusFilter(params.get('status') || 'all');
    } else {
      setStatusFilter('all');
    }
    if (params.has('sort')) {
      setSort(params.get('sort') || 'default');
    } else {
      setSort('default');
    }
    setPage(1);
  }, [currentPath, initialCategorySlug]);

  useEffect(() => {
    let active = true;
    setLoading(true);

    const qs = new URLSearchParams();
    if (search.trim()) qs.set('search', search.trim());
    if (categorySlug) qs.set('category', categorySlug);
    if (statusFilter && statusFilter !== 'all') qs.set('status', statusFilter);
    if (country) qs.set('country', country);
    if (minPrice) qs.set('minPrice', minPrice);
    if (maxPrice) qs.set('maxPrice', maxPrice);
    qs.set('sort', sort);
    qs.set('page', String(page));
    qs.set('limit', '12');

    apiFetch<{
      items: Product[];
      total: number;
      totalPages: number;
    }>(`/api/products?${qs.toString()}`)
      .then((res) => {
        if (!active) return;
        setProducts(res.items);
        setTotal(res.total);
        setTotalPages(res.totalPages);
      })
      .catch(() => {
        if (active) setProducts([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [search, categorySlug, statusFilter, country, minPrice, maxPrice, sort, page]);

  useEffect(() => {
    let active = true;
    apiFetch<{ items: Product[] }>('/api/products?sort=default&limit=100')
      .then((res) => {
        if (!active) return;
        const map: Record<string, Product> = {};
        for (const p of res.items) {
          map[p.slug] = p;
        }
        setShowcaseMap(map);
      })
      .catch(() => {
        // optional bottom strip
      });
    return () => {
      active = false;
    };
  }, []);

  const clearAllFilters = () => {
    setSearch('');
    setCategorySlug('');
    setStatusFilter('all');
    setMinPrice('');
    setMaxPrice('');
    setSort('default');
    setPage(1);
  };

  const activeCategory = categories.find((c) => c.slug === categorySlug);
  const startResult = total === 0 ? 0 : (page - 1) * 12 + 1;
  const endResult = Math.min(page * 12, total);

  const filterForm = (
    <div className="space-y-6">
      <div>
        <label className="block text-xs font-bold tracking-wider text-[#111111] mb-2 uppercase">
          Browse
        </label>
        <div className="w-8 h-[2px] bg-[#E5E5E5] mb-3" />
        <div className="divide-y divide-[#F0F0F0]">
          <button
            type="button"
            onClick={() => {
              setCategorySlug('');
              setPage(1);
            }}
            className={`w-full text-left py-2 px-1 text-sm cursor-pointer transition-colors ${
              categorySlug === ''
                ? 'text-[#07558C] font-semibold'
                : 'text-[#484848] hover:text-[#07558C]'
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setCategorySlug(cat.slug);
                setPage(1);
              }}
              className={`w-full text-left py-2 px-1 text-sm flex items-center justify-between cursor-pointer transition-colors ${
                cat.parentId ? 'pl-4 text-xs' : ''
              } ${
                categorySlug === cat.slug
                  ? 'text-[#07558C] font-semibold'
                  : 'text-[#484848] hover:text-[#07558C]'
              }`}
            >
              <span className="truncate">{cat.name}</span>
              <span className="text-xs text-[#777777] tabular-nums ml-2">
                {cat.productCount ?? 0}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="border-t border-[#E5E5E5] pt-5">
        <label className="block text-xs font-bold tracking-wider text-[#111111] mb-2 uppercase">
          Filter by Price ({settings?.currency || 'USD'})
        </label>
        <div className="w-8 h-[2px] bg-[#E5E5E5] mb-3" />
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min="0"
            placeholder="30"
            value={minPrice}
            onChange={(e) => {
              setMinPrice(e.target.value);
              setPage(1);
            }}
            className="w-full bg-white border border-[#E5E5E5] px-3 py-2 text-sm tabular-nums focus:outline-none focus:border-[#07558C]"
          />
          <input
            type="number"
            min="0"
            placeholder="850"
            value={maxPrice}
            onChange={(e) => {
              setMaxPrice(e.target.value);
              setPage(1);
            }}
            className="w-full bg-white border border-[#E5E5E5] px-3 py-2 text-sm tabular-nums focus:outline-none focus:border-[#07558C]"
          />
        </div>
        <p className="text-[11px] text-[#777777] mt-1.5 tabular-nums">
          Catalog range: $35 — $850
        </p>
      </div>

      <div className="border-t border-[#E5E5E5] pt-5">
        <label className="block text-xs font-bold tracking-wider text-[#111111] mb-2 uppercase">
          Destination Country
        </label>
        <select
          value={country}
          onChange={(e) => {
            setCountry(e.target.value);
            setPage(1);
          }}
          className="w-full bg-white border border-[#E5E5E5] px-3 py-2 text-sm text-[#111111] focus:outline-none focus:border-[#07558C]"
        >
          {(settings?.supportedCountries || [{ code: 'US', name: 'United States' }]).map(
            (c) => (
              <option key={c.code} value={c.code}>
                {c.name} ({c.code})
              </option>
            )
          )}
        </select>
        <p className="text-[11px] text-[#777777] mt-1.5">
          Purchase eligibility updates based on destination compliance.
        </p>
      </div>

      <div className="border-t border-[#E5E5E5] pt-5">
        <label className="block text-xs font-bold tracking-wider text-[#111111] mb-2 uppercase">
          Availability &amp; Verification
        </label>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="w-full bg-white border border-[#E5E5E5] px-3 py-2 text-sm text-[#111111] focus:outline-none focus:border-[#07558C]"
        >
          <option value="all">All Catalog Items</option>
          <option value="pending_review">Pending Verification</option>
          <option value="approved_display">Approved for Display</option>
          <option value="approved">Approved for Sale</option>
          <option value="available">Eligible for Checkout in {country}</option>
          <option value="restricted">Restricted</option>
          <option value="suspended">Suspended</option>
          <option value="research_only">Research-Use Only Directory</option>
        </select>
      </div>

      <button
        type="button"
        onClick={clearAllFilters}
        className="w-full py-2.5 px-4 text-xs font-semibold border border-[#111111] text-[#111111] hover:bg-[#F5F5F5] cursor-pointer"
      >
        Clear All Filters
      </button>
    </div>
  );

  const renderShowcaseColumn = (title: string, slugs: string[]) => {
    const items = slugs.map((s) => showcaseMap[s]).filter(Boolean);
    return (
      <div>
        <h2 className="text-xs font-bold tracking-wider uppercase text-[#484848] mb-2">
          {title}
        </h2>
        <div className="w-8 h-[2px] bg-[#E5E5E5] mb-4" />
        <div className="divide-y divide-[#F0F0F0]">
          {items.map((item) => (
            <button
              key={`${title}-${item.id}`}
              type="button"
              onClick={() => navigate(`/product/${item.slug}`)}
              className="w-full py-2.5 flex items-center gap-3 text-left group cursor-pointer"
            >
              <img
                src={item.imageUrl}
                alt={item.name}
                loading="lazy"
                className="w-12 h-12 object-contain bg-white border border-[#F0F0F0] p-1 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-sm text-[#111111] group-hover:text-[#07558C] transition-colors truncate">
                  {item.name}
                </p>
                <p className="text-xs font-semibold text-[#111111] tabular-nums">
                  {item.price !== null
                    ? formatCurrency(item.price, item.currency)
                    : '—'}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="bg-white min-h-[70vh]">
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 pt-8 pb-12">
        {/* Top Breadcrumb + Showing Count + Sort Toolbar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 mb-8 border-b border-[#E5E5E5]">
          <div>
            <nav
              aria-label="Breadcrumb"
              className="text-xs sm:text-sm uppercase tracking-wide text-[#777777] flex items-center gap-2 flex-wrap"
            >
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/');
                }}
                className="hover:text-[#07558C]"
              >
                HOME
              </a>
              <span>/</span>
              <span className="text-[#111111] font-semibold">
                {activeCategory ? activeCategory.name.toUpperCase() : 'SHOP'}
              </span>
              {page > 1 && (
                <>
                  <span>/</span>
                  <span className="text-[#111111] font-semibold">
                    PAGE {page}
                  </span>
                </>
              )}
            </nav>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#111111] mt-1">
              {activeCategory ? activeCategory.name : 'Shop All Products'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(true)}
              className="lg:hidden inline-flex items-center gap-2 border border-[#111111] px-3.5 py-2 text-xs font-semibold text-[#111111] cursor-pointer whitespace-nowrap"
            >
              <SlidersHorizontal size={15} />
              Filters
            </button>
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search products..."
              aria-label="Search products"
              className="w-44 sm:w-56 bg-white border border-[#E5E5E5] px-3 py-2 text-xs sm:text-sm text-[#111111] focus:outline-none focus:border-[#07558C]"
            />
            <span className="text-xs sm:text-sm text-[#484848] tabular-nums whitespace-nowrap">
              {total > 0
                ? `Showing ${startResult}–${endResult} of ${total} results`
                : '0 results'}
            </span>
            <select
              aria-label="Sort products"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
              className="bg-white border border-[#E5E5E5] px-3 py-2 text-xs sm:text-sm text-[#111111] focus:outline-none focus:border-[#07558C]"
            >
              <option value="default">Default sorting</option>
              <option value="alpha">Alphabetical (A–Z)</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="featured">Sort: Featured</option>
              <option value="newest">Sort: Newest</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 items-start">
          {/* Desktop Sidebar */}
          <aside className="hidden lg:block pr-2 bg-white">
            {filterForm}
          </aside>

          {/* Product Grid */}
          <div className="lg:col-span-3">
            {loading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-5">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="border border-[#E5E5E5] h-80 bg-[#F5F5F5]"
                  />
                ))}
              </div>
            ) : products.length === 0 ? (
              <div className="border border-[#E5E5E5] p-12 text-center bg-[#F5F5F5]">
                <p className="text-sm font-medium text-[#111111] mb-2">
                  No products matched your current filters.
                </p>
                <p className="text-xs text-[#777777] mb-5">
                  Try clearing one or more filters or changing your destination country.
                </p>
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="bg-[#07558C] hover:bg-[#123B5B] text-white text-xs font-semibold px-5 py-2.5 cursor-pointer"
                >
                  Clear All Filters
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 sm:gap-5">
                  {products.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>

                {totalPages > 1 && (
                  <div className="mt-10 flex items-center justify-center gap-2">
                    <button
                      type="button"
                      aria-label="Previous page"
                      disabled={page <= 1}
                      onClick={() => {
                        setPage((p) => Math.max(1, p - 1));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="w-9 h-9 rounded-full border border-[#484848] flex items-center justify-center text-[#111111] disabled:opacity-35 cursor-pointer hover:border-[#07558C]"
                    >
                      <ChevronLeft size={16} />
                    </button>

                    {Array.from({ length: totalPages }).map((_, idx) => {
                      const pNum = idx + 1;
                      const isActive = pNum === page;
                      return (
                        <button
                          key={pNum}
                          type="button"
                          onClick={() => {
                            setPage(pNum);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className={`w-9 h-9 rounded-full text-xs font-semibold tabular-nums flex items-center justify-center cursor-pointer transition-colors ${
                            isActive
                              ? 'bg-[#07558C] text-white border border-[#07558C]'
                              : 'bg-white text-[#111111] border border-[#484848] hover:border-[#07558C]'
                          }`}
                        >
                          {pNum}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      aria-label="Next page"
                      disabled={page >= totalPages}
                      onClick={() => {
                        setPage((p) => Math.min(totalPages, p + 1));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="w-9 h-9 rounded-full border border-[#484848] flex items-center justify-center text-[#111111] disabled:opacity-35 cursor-pointer hover:border-[#07558C]"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Bottom 3-Column Reference Showcase Strip */}
        {Object.keys(showcaseMap).length > 0 && (
          <div className="mt-16 pt-12 border-t border-[#E5E5E5] grid grid-cols-1 md:grid-cols-3 gap-10">
            {renderShowcaseColumn('Latest', SHOWCASE_SLUGS.latest)}
            {renderShowcaseColumn('Best Selling', SHOWCASE_SLUGS.bestSelling)}
            {renderShowcaseColumn('Top Rated', SHOWCASE_SLUGS.topRated)}
          </div>
        )}
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/45"
            onClick={() => setMobileFiltersOpen(false)}
          />
          <div className="relative z-10 w-80 max-w-[85vw] bg-white h-full overflow-y-auto p-5">
            <div className="flex items-center justify-between pb-4 mb-5 border-b border-[#E5E5E5]">
              <h2 className="font-display text-base font-semibold text-[#111111]">
                Filter Products
              </h2>
              <button
                type="button"
                aria-label="Close filters"
                onClick={() => setMobileFiltersOpen(false)}
                className="p-1.5 text-[#484848]"
              >
                <X size={20} />
              </button>
            </div>
            {filterForm}
          </div>
        </div>
      )}
    </div>
  );
}
