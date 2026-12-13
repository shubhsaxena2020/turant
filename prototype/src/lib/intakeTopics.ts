export const intakeTopics = [
  { id: 'upi', label: 'UPI payment', icon: 'upi', prompt: 'What happened with your UPI payment?' },
  { id: 'card', label: 'Card', icon: 'card', prompt: 'What happened with your card?' },
  { id: 'call', label: 'Fake call', icon: 'phone', prompt: 'What did the caller ask you to do?' },
  { id: 'otp', label: 'OTP shared', icon: 'otp', prompt: 'What happened after you shared the OTP? Leave out the code itself.' },
  { id: 'loan', label: 'Loan app', icon: 'bank', prompt: 'What happened with the loan app?' },
] as const;

export function intakeTopic(id?: string | null) {
  return intakeTopics.find(topic => topic.id === id);
}
