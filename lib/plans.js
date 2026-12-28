/** Founding-member prices. Plus and Family include up to 6 trusted contacts. */
export const PLANS = {
  free: {
    id: "free",
    name: "Free",
    monthly: 0,
    yearly: 0,
    contacts: 1,
    checkinsPerDay: 1,
    safetyPages: false,
    photos: false,
    seats: 1,
  },
  plus: {
    id: "plus",
    name: "Plus",
    monthly: 5.99,
    yearly: 59.99,
    contacts: 6,
    checkinsPerDay: Infinity,
    safetyPages: true,
    photos: true,
    seats: 1,
  },
  family: {
    id: "family",
    name: "Family",
    monthly: 12.99,
    yearly: 129.99,
    contacts: 6,
    checkinsPerDay: Infinity,
    safetyPages: true,
    photos: true,
    seats: 6,
  },
};

export function planOf(account) {
  return PLANS[account?.plan] || PLANS.free;
}

export const PRICING_NOTE =
  "Founding member prices: Free $0, Plus $5.99/month or $59.99/year, Family $12.99/month or $129.99/year. Free includes 1 trusted contact. Plus and Family include up to 6.";
