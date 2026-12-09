// As datas chegam como "2026-12-11". Cortar o texto evita erro de fuso horário.
export const diaMes = (data: string) => `${data.slice(8, 10)}/${data.slice(5, 7)}`;
export const dataCompleta = (data: string) => `${diaMes(data)}/${data.slice(0, 4)}`;
export const porcento = (valor: number) => `${Math.round(valor * 100)}%`;
