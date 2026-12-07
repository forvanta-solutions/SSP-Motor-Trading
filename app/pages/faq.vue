<script setup lang="ts">
definePageMeta({ layout: 'public' })
useSeoMeta({
  title: 'Frequently asked questions | SSP Motor Trading',
  description: 'Answers about vehicle reservations, customer imports, appointments, tracking, and handover.',
})

const questions = [
  {
    question: 'Does a reservation require a deposit?',
    answer: 'No. A reservation allocates a vehicle for a defined period without a deposit. The selling price is confirmed when the reservation is converted to a sale.',
  },
  {
    question: 'Does an import request place an order?',
    answer: 'No. An import request starts a conversation with our team. A customer-specific import is prepared separately after the requirements and agreement are reviewed.',
  },
  {
    question: 'How are payments arranged for a customer-specific import?',
    answer: 'A required advance is verified before the vehicle is purchased. The down payment is a separate agreed stage. The final balance may be settled by the customer, a finance company, or both.',
  },
  {
    question: 'Does an appointment reserve a vehicle?',
    answer: 'No. A showroom visit or test-drive request does not allocate a vehicle. Our team reviews the request and confirms the arrangement separately.',
  },
  {
    question: 'How can I check my import progress?',
    answer: 'Use your IMP reference and the phone number on your customer record to view available milestones. Tracking stops when the import is completed or access is revoked.',
  },
  {
    question: 'When can a vehicle be handed over?',
    answer: 'Handover takes place only after the full selling price has been received and verified and the required vehicle and document checks are complete.',
  },
]
</script>

<template>
  <UContainer class="max-w-3xl space-y-10 py-12 sm:py-16">
    <div class="space-y-3">
      <h1 class="text-4xl font-semibold tracking-tight">Frequently asked questions</h1>
      <p class="text-[#52615a]">A quick guide to the SSP Motor Trading process.</p>
    </div>
    <div class="divide-y divide-[#d9dbd5] rounded-2xl border border-[#d9dbd5] bg-white px-6">
      <section v-for="item in questions" :key="item.question" class="space-y-3 py-6">
        <h2 class="text-lg font-semibold">{{ item.question }}</h2>
        <p class="leading-relaxed text-[#52615a]">{{ item.answer }}</p>
      </section>
    </div>
    <p class="text-sm text-[#52615a]">
      Need help with a specific vehicle or import?
      <NuxtLink to="/enquire" class="font-semibold text-[#202522] underline underline-offset-4">Send an enquiry</NuxtLink>.
    </p>
  </UContainer>
</template>
