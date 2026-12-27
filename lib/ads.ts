/** 애드센스 게시자 ID(ca-pub-숫자)와 광고 단위 ID. 형식이 틀리면 광고를 켜지 않는다. */
const id = (process.env.NEXT_PUBLIC_ADSENSE_CLIENT ?? "").trim().replace(/^pub-/, "ca-pub-");
const unit = (process.env.NEXT_PUBLIC_ADSENSE_SLOT ?? "").trim();
export const adClient = /^ca-pub-\d{10,20}$/.test(id) ? id : null;
export const adSlot = /^\d{5,20}$/.test(unit) ? unit : null;
