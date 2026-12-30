import { formatDepartmentLabel } from '../data/catalogConfig';
import { CartItem, Order, Product } from '../types/store';

export function sanitizeWhatsappDigits(phone: string): string {
  const digits = phone.replace(/[^0-9]/g, '');
  return digits.length >= 7 ? digits : '14158904420';
}

export function buildWhatsappUrl(phone: string, message: string): string {
  const digits = sanitizeWhatsappDigits(phone);
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildProductWhatsappMessage(
  product: Product,
  size: string,
  color: string,
  unitPrice: number
): string {
  return [
    `Hello KOVA Atelier,`,
    `I would like to inquire / order via WhatsApp:`,
    `• Item: ${product.name} (SKU: ${product.sku})`,
    `• Department: ${formatDepartmentLabel(product.department)} / ${product.category}`,
    `• Size: ${size} | Color: ${color}`,
    `• Price: PKR ${Math.round(unitPrice).toLocaleString('en-US')}`,
    ``,
    `Could you confirm availability and delivery timeline?`,
  ].join('\n');
}

export function buildCartWhatsappMessage(
  cart: CartItem[],
  getUnitPrice: (product: Product) => number,
  subtotal: number,
  discountTotal: number,
  shippingFee: number,
  grandTotal: number,
  promoCode?: string
): string {
  const lines = cart.map((item, idx) => {
    const unit = getUnitPrice(item.product);
    return `${idx + 1}. ${item.product.name} (${item.size}, ${item.color}) × ${item.quantity} — PKR ${Math.round(unit * item.quantity).toLocaleString('en-US')}`;
  });

  return [
    `Hello KOVA Atelier,`,
    `I would like to place this order via WhatsApp:`,
    ...lines,
    ``,
    `Subtotal: PKR ${Math.round(subtotal).toLocaleString('en-US')}`,
    ...(discountTotal > 0 && promoCode
      ? [`Promo (${promoCode}): -PKR ${Math.round(discountTotal).toLocaleString('en-US')}`]
      : []),
    `Shipping: ${shippingFee === 0 ? 'Free' : `PKR ${Math.round(shippingFee).toLocaleString('en-US')}`}`,
    `Total: PKR ${Math.round(grandTotal).toLocaleString('en-US')}`,
  ].join('\n');
}

export function buildOrderWhatsappMessage(order: Order): string {
  return [
    `Hello KOVA Atelier Concierge,`,
    `I am checking on Order ${order.orderNumber} (Tracking: ${order.trackingCode}).`,
    `Status: ${order.status} | Total: PKR ${Math.round(order.total).toLocaleString('en-US')} (${order.paymentMethod}).`,
  ].join('\n');
}
