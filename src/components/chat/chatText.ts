/** Converte o markdown da resposta para a formatação aceita pelo WhatsApp. */
export function toWhatsAppText(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, '*$1*')
    .replace(/### (.*?)\n/g, '*$1*\n')
    .replace(/## (.*?)\n/g, '*$1*\n')
    .replace(/# (.*?)\n/g, '*$1*\n')
    .replace(/```([\s\S]*?)```/g, '$1')
    .trim();
}
