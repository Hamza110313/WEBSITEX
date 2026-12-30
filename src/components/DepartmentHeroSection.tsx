import { ArrowRight } from 'lucide-react';
import { ResilientImage } from './ResilientImage';
import { BEAUTY_HERO_IMAGE, DEPARTMENT_CATEGORIES } from '../data/catalogConfig';
import { StoreView } from '../types/store';

interface DepartmentHeroSectionProps {
  activeView: StoreView;
  categoryFilter: string;
  setCategoryFilter: (cat: string) => void;
  scrollToCatalog: () => void;
}

export function DepartmentHeroSection({
  activeView,
  categoryFilter,
  setCategoryFilter,
  scrollToCatalog,
}: DepartmentHeroSectionProps) {
  return (
    <>
      {/* Men Section Opening Banner */}
      {activeView === 'men' && (
        <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-6">
          <button
            type="button"
            onClick={scrollToCatalog}
            aria-label="Shop Menswear Sweaters Collection"
            className="block w-full rounded-md overflow-hidden border border-[#E5E4E0] bg-white hover:border-[#141413] transition-colors cursor-pointer group"
          >
            <div className="aspect-[29/10] w-full overflow-hidden bg-[#F3F2EF]">
              <ResilientImage
                src="/assets/aistudio/image_d1ddfa75.png"
                alt="Menswear Sweaters Fall/Winter Collection"
                loading="eager"
                fetchPriority="high"
                sizes="(max-width: 1024px) 96vw, 1376px"
                className="w-full h-full object-cover object-top group-hover:scale-[1.01] transition-transform duration-500"
              />
            </div>
          </button>
        </section>
      )}

      {/* Women Section Opening Showcase */}
      {activeView === 'women' && (
        <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-6">
          <div className="bg-white border border-[#E5E4E0] rounded-md overflow-hidden">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 items-stretch">
              <button
                type="button"
                onClick={() => {
                  setCategoryFilter('Jackets');
                  scrollToCatalog();
                }}
                aria-label="Shop Women's Trench Coats & Outerwear"
                className="lg:col-span-3 aspect-[3/4] sm:aspect-auto sm:min-h-[300px] lg:max-h-[420px] bg-[#F3F2EF] overflow-hidden group cursor-pointer block"
              >
                <ResilientImage
                  src="/assets/aistudio/image_2a7e0379.png"
                  alt="Women's Camel Trench Coat Editorial Look"
                  className="w-full h-full object-cover object-center group-hover:scale-[1.02] transition-transform duration-500"
                />
              </button>

              <div className="sm:col-span-2 lg:col-span-6 lg:order-2 order-3 p-5 sm:p-8 flex flex-col justify-between gap-5 min-w-0 border-t lg:border-t-0 lg:border-x border-[#E5E4E0]">
                <div className="space-y-2.5 min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1B4332]">
                    Women · Autumn / Winter Edit
                  </p>
                  <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-semibold text-[#141413] leading-tight break-words">
                    Tailored Trenches, Winter Outerwear &amp; Knits
                  </h1>
                  <p className="text-sm text-[#63625E] leading-relaxed max-w-xl">
                    Architectural camel trench coats, tailored wool blazers, insulated winter
                    puffers, and fine-gauge cashmere knits crafted for cold-weather layering.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryFilter('Jackets');
                      scrollToCatalog();
                    }}
                    className="h-11 px-5 rounded-md bg-[#1B4332] hover:bg-[#143326] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>Shop Winter Coats</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryFilter('All');
                      scrollToCatalog();
                    }}
                    className="h-11 px-5 rounded-md border border-[#141413] bg-white hover:bg-[#F3F2EF] text-[#141413] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>Browse All Women&apos;s</span>
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setCategoryFilter('All');
                  scrollToCatalog();
                }}
                aria-label="Shop Women's Cold-Weather Knits"
                className="lg:col-span-3 lg:order-3 order-2 aspect-[3/4] sm:aspect-auto sm:min-h-[300px] lg:max-h-[420px] bg-[#F3F2EF] overflow-hidden group cursor-pointer block"
              >
                <ResilientImage
                  src="/assets/aistudio/image_4420ca46.png"
                  alt="Women's Winter Outerwear & Cold-Weather Knits"
                  className="w-full h-full object-cover object-top group-hover:scale-[1.02] transition-transform duration-500"
                />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Beauty & Makeup Dedicated Page Opening Flatlay, Hero & Category Strip */}
      {activeView === 'beauty' && (
        <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-6 space-y-6">
          <button
            type="button"
            onClick={() => {
              setCategoryFilter('All');
              scrollToCatalog();
            }}
            aria-label="Shop KOVA Beauty & Makeup Collection"
            className="block w-full rounded-md overflow-hidden border border-[#E5E4E0] bg-white hover:border-[#141413] transition-colors cursor-pointer group"
          >
            <div className="aspect-[16/9] max-h-[460px] w-full overflow-hidden bg-[#F3F2EF]">
              <ResilientImage
                src="/src/assets/images/beauty_opening_flatlay_1796197474509.jpg"
                alt="KOVA Beauty & Makeup Editorial Flatlay Collection"
                className="w-full h-full object-cover object-center group-hover:scale-[1.01] transition-transform duration-500"
              />
            </div>
          </button>

          <div className="bg-white border border-[#E5E4E0] rounded-md overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-5 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6 min-w-0">
                <div className="space-y-3 min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1B4332]">
                    KOVA Beauty Atelier · Makeup
                  </p>
                  <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-[#141413] leading-[1.08] break-words">
                    Luminous Complexion, Velvet Pigment &amp; Studio Tools
                  </h1>
                  <p className="text-sm text-[#63625E] leading-relaxed max-w-md">
                    Skincare-infused serum foundations, pure mineral eyeshadow palettes, satin cheek compacts, and sculpted matte lipsticks formulated for effortless everyday wear.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryFilter('Lips');
                      scrollToCatalog();
                    }}
                    className="h-11 px-5 rounded-md bg-[#1B4332] hover:bg-[#143326] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>Shop Lipsticks &amp; Complexion</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryFilter('All');
                      scrollToCatalog();
                    }}
                    className="h-11 px-5 rounded-md border border-[#141413] bg-white hover:bg-[#F3F2EF] text-[#141413] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>Browse All Makeup</span>
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-3 pt-4 border-t border-[#E5E4E0] text-xs">
                  <div>
                    <p className="font-semibold text-[#141413]">Formulation</p>
                    <p className="text-[#63625E] mt-0.5">Clean Mineral</p>
                  </div>
                  <div>
                    <p className="font-semibold text-[#141413]">Active Care</p>
                    <p className="text-[#63625E] mt-0.5">Squalane &amp; HA</p>
                  </div>
                  <div>
                    <p className="font-semibold text-[#141413]">Standard</p>
                    <p className="text-[#63625E] mt-0.5">Cruelty-Free</p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 aspect-[16/10] lg:aspect-auto bg-[#F3F2EF] overflow-hidden">
                <ResilientImage
                  src={BEAUTY_HERO_IMAGE}
                  alt="KOVA Beauty Atelier Makeup Collection on Travertine Stone"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* Quick Makeup Category Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            {(['All', ...DEPARTMENT_CATEGORIES.Beauty] as const).map((cat) => {
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setCategoryFilter(cat);
                    scrollToCatalog();
                  }}
                  className={`h-9 px-3.5 rounded-md border text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#141413] text-white border-[#141413]'
                      : 'bg-white text-[#141413] border-[#E5E4E0] hover:border-[#141413]'
                  }`}
                >
                  {cat === 'All' ? 'All Makeup' : cat}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Teens Section Opening Banner */}
      {activeView === 'kids' && (
        <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-6">
          <button
            type="button"
            onClick={scrollToCatalog}
            aria-label="Shop Teens Collection"
            className="block w-full rounded-md overflow-hidden border border-[#E5E4E0] bg-white hover:border-[#141413] transition-colors cursor-pointer group"
          >
            <div className="w-full overflow-hidden bg-[#F3F2EF]">
              <ResilientImage
                src="/assets/aistudio/image_1b7d2e90.png"
                alt="Teens Winter Featured Collection"
                className="w-full h-auto block object-cover group-hover:scale-[1.01] transition-transform duration-500"
              />
            </div>
          </button>
        </section>
      )}
    </>
  );
}
