export const formatCurrency = (amount = 0) =>
  new Intl.NumberFormat('en-IN', {
    currency: 'INR',
    maximumFractionDigits: 0,
    style: 'currency',
  }).format(amount)

export const formatDate = (date?: string | null) => {
  if (!date) return 'Not scheduled'

  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(date))
}

export const startCase = (value?: string | null) =>
  value
    ? value
        .replace(/([A-Z])/g, ' $1')
        .replace(/^./, (letter) => letter.toUpperCase())
        .trim()
    : 'Not set'

