import type { Product } from '../../contexts/AppContext';

export type Category = Product['category'];

export const CATEGORY_LABEL: Record<Category, string> = {
  Syngular: 'Syngular',
  'Certifica+': 'Certifica+',
  Parcerias: 'Parcerias e ARs',
  'Pos-Venda': 'Pós-venda e suporte',
  Reativacao: 'Reativação de carteira',
};

export const CATEGORIES = Object.keys(CATEGORY_LABEL) as Category[];

/** Gera o número de protocolo do item (KB-AAAAMMDD-NNNN) e a data de registro legível. */
export function newProtocol(now = new Date()): { protocolNumber: string; registeredAt: string } {
  const date = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const random = Math.floor(1000 + Math.random() * 9000);
  const time = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return { protocolNumber: `KB-${date}-${random}`, registeredAt: `${now.toLocaleDateString('pt-BR')} às ${time}` };
}
