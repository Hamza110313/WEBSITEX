import { ArrowRight } from 'lucide-react';
import { ResilientImage } from './ResilientImage';
import { StoreView } from '../types/store';

interface EditorialSectionProps {
  onSelectDepartmentCatalog: (view: StoreView) => void;
  scrollToCatalog: () => void;
}

const EDITORIAL_CARDS: {
  label: string;
  title: string;
  imageUrl: string;
  view: StoreView;
}[] = [
  {
    label: 'Women · Coats',
    title: 'Camel Belted Wool Trench',
    imageUrl: '/src/assets/images/women_model_editorial_coat_1796127984674.jpg',
    view: 'women',
  },
  {
    label: 'Women · Tailoring',
    title: 'Emerald Wool Blazer Set',
    imageUrl: '/src/assets/images/women_winter_blazer_model_1796127986378.jpg',
    view: 'women',
  },
  {
    label: 'Men · Outerwear',
    title: 'Obsidian Down Puffer',
    imageUrl: '/src/assets/images/men_model_puffer_lookbook_1796127986359.jpg',
    view: 'men',
  },
  {
    label: 'Teens · Winter',
    title: 'Sherpa Denim & Fleece Set',
    imageUrl: '/src/assets/images/kids_model_winter_set_1796127987514.jpg',
    view: 'kids',
  },
];

export function EditorialSection({
  onSelectDepartmentCatalog,
  scrollToCatalog,
}: EditorialSectionProps) {
  return (
    <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pb-12 sm:pb-16">
      <div className="bg-white border border-[#E5E4E0] rounded-md overflow-hidden mb-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 aspect-[16/9] lg:aspect-auto bg-[#F3F2EF] overflow-hidden">
            <ResilientImage
              src="/src/assets/images/atelier_models_lookbook_banner_1796127987786.jpg"
              alt="KOVA Atelier Men, Women, and Teens Editorial Models Lookbook"
              loading="lazy"
              sizes="(max-width: 1024px) 94vw, 58vw"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="lg:col-span-5 p-6 sm:p-10 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1B4332]">
                Seasonal Cast &amp; Styling
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#141413] leading-tight">
                Editorial Models &amp; Outerwear Lookbook
              </h2>
              <p className="text-sm text-[#63625E] leading-relaxed">
                Explore tailored camel trenches, forest-emerald blazers, hooded obsidian puffers, cable-knit merino sweaters, and plush teens winter outerwear worn across our studio cast.
              </p>
            </div>
            <button
              type="button"
              onClick={scrollToCatalog}
              className="self-start h-11 px-5 rounded-md bg-[#141413] hover:bg-[#1B4332] text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <span>Shop Featured Looks</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {EDITORIAL_CARDS.map((card) => (
          <button
            key={card.title}
            type="button"
            onClick={() => onSelectDepartmentCatalog(card.view)}
            className="group text-left bg-white border border-[#E5E4E0] hover:border-[#141413] rounded-md overflow-hidden transition-colors cursor-pointer"
          >
            <div className="aspect-[4/3] bg-[#F3F2EF] overflow-hidden">
              <ResilientImage
                src={card.imageUrl}
                alt={card.title}
                loading="lazy"
                sizes="(max-width: 640px) 94vw, (max-width: 1024px) 48vw, 25vw"
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
              />
            </div>
            <div className="p-4 flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1B4332]">
                  {card.label}
                </p>
                <p className="font-display text-base font-semibold text-[#141413] mt-0.5">
                  {card.title}
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-[#141413] shrink-0 group-hover:translate-x-1 transition-transform" />
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
