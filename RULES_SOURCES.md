# RULES_SOURCES.md

Every rule constant used by the Parking Ticket Desk engine is captured here with
its source URL and capture date. The desk refuses any date or amount it cannot
trace to this file. Captured 2026-12-28 unless noted. Unofficial information tool;
not legal advice.

## Council PCN lane (England and Wales)

Source: https://gov.uk/parking-tickets/challenging-a-ticket (GOV.UK)
- "You have 28 days to challenge a PCN. If you do it within 14 days and your
  challenge is rejected, you may only have to pay 50% of the fine."
- On-the-spot (windscreen) PCN -> "Make an informal challenge with the council".
- Postal PCN / notice to owner -> "Make a formal challenge (called a
  'representation') with the council".
- "You have 28 days to make a formal challenge (called a 'representation') after
  you get a notice to owner."
- "If your formal challenge is rejected You'll get a 'notice of rejection' - it
  will give you 28 days to pay or appeal to an independent tribunal. If you do
  not pay or appeal, you'll have to pay a late penalty ('charge certificate')."

Source: https://www.tpt.gov.uk/parking-pcn-and-appeal-process (Traffic Penalty Tribunal)
- "The challenge should be made as soon as possible (within 28 days of the PCN
  issue date)". "If a challenge is made within 14 days of the PCN issue date, the
  Authority will usually hold the PCN at the 50% discounted rate".
- "The PCN will also contain details of any applicable discount period (14 or
  21 days)" [postal PCN context].
- "If unsuccessful and you do not pay the PCN OR the PCN has remained unpaid or
  unchallenged for 28 days after it was first issued, the Authority will issue a
  Notice to Owner (NtO) requesting the full penalty charge".
- "Representations should be made as soon as possible (within 28 days of the NtO,
  or PCN issue date [if the PCN was sent by post])."
- Notice of Rejection "can take up to 56 days" to be issued.
- "At this stage, you have 28 days to either pay the PCN or appeal to the Tribunal."
- PCN stays at the 50% discounted rate pending tribunal outcome if it was
  challenged within 14 days ("usually").

Source: https://www.gov.uk/appeal-against-a-penalty-charge-notice (GOV.UK)
- "Before you can appeal, you must make a formal challenge (called a
  'representation')."
- "If it's rejected, you'll get a 'notice of rejection' in the post. After you've
  received the notice, you have 28 days to make an appeal."
- Appeal route: "London Tribunals if your PCN was issued in London - the Traffic
  Penalty Tribunal if your PCN was issued outside London, in England or Wales".

Source: https://www.tpt.gov.uk/want-to-appeal (Traffic Penalty Tribunal)
- Appeal requires the NoR letter details: "'Notice of Rejection Date' and a
  'PIN Code'", plus Vehicle Registration Number and PCN number.
- "You have 28 days to submit an appeal after receiving an NoR letter."
- If representations unanswered within 2 months, contact the authority.
- Charge Certificate / Order for Recovery / bailiff letter = "may be too late" for TPT.

Source: https://tfl.gov.uk/modes/driving/os-challenge-a-penalty-charge-notice (TfL)
- TfL-issued PCNs (red route, congestion, LEZ): "make sure you make a
  representation within 28 days of the date of the PCN."
- Defined TfL representation grounds include: restriction invalid or illegal;
  vehicle taken without consent; penalty charge exceeds applicable amount or NtO
  served out of time; not the owner/keeper at the time; vehicle hire firm supplied
  hirer's name; penalty already paid in full or at reduced amount; procedural
  impropriety by the enforcement authority.
- "You can lodge an online or written appeal with London Tribunals within 28 days
  of receiving a Notice of Rejection letter."

## Private land lane (Parking Charge Notices)

Source: https://www.gov.uk/parking-tickets/challenging-a-ticket (GOV.UK)
- "Check the ticket to find out who the issuer is. Contact them to find out how
  to challenge the private parking ticket. If your challenge is rejected, you can
  appeal to an independent appeals service."
- "Appeal to: POPLA (Parking on Private Land Appeals), if the operator is a member
  of the British Parking Association (BPA) - IAS (Independent Appeals Service), if
  the operator is a member of the International Parking Community (IPC)."

Source: https://www.popla.co.uk/ (POPLA, captured 2026-12-28)
- "POPLA is an independent appeals service for Parking Charge Notices issued on
  private land." "FREE to all motorists".
- "If your appeal is successful, you do not need to pay the parking charge notice.
  However, if your appeal is unsuccessful, the parking operator will expect you to
  make payment. If you delay payment beyond 28 days, the operator may add
  additional charges or refer your case to debt collection."
- "Assessors will make decisions based on: Relevant law; The British Parking
  Association's code of practice; Evidence provided by both parties."

## Captured 2026-12-29 (M2 engine-constant verification)

Source: https://appealform.popla.co.uk/ (POPLA appeal form landing)
- "We must receive your appeal within 28 days from the date of the operator's
  notice of rejection."

Source: https://www.popla.co.uk/appeal-guide (POPLA)
- The POPLA verification code comes from the operator's rejection letter; if not
  received, the operator provides one "but only if you appealed within 28 days of
  receiving your Parking Charge Notice".

Source: https://www.theias.org/before-you-appeal (Independent Appeals Service)
- "Time Frame: You have 28 days from the date the parking operator rejects your
  appeal to submit a Standard Appeal to the IAS." Standard appeal is free; "The
  parking operator must suspend enforcement of the parking charge while your
  appeal is being considered".
- "Once a parking charge has been paid, it cannot be appealed to the IAS."
- Non-standard appeals: "up to 12 months from when the parking charge was
  issued", "a £15 non-refundable contribution", binding, must be agreed by the
  operator.
- IAS will not consider appeals where the charge was imposed more than 12 months
  ago, where no operator appeal was made first, or where another ADR entity or
  court has begun dealing with the matter.
- Appeals Charter (Government Code): cancellation examples include a minor
  registration typing error, emergency/illness/breakdown, certain medical or
  childcare delays, traffic or physical obstruction, non-working payment
  facilities; reduced-charge (£20) examples include a valid permit held but not
  displayed, significant registration-entry errors, undisplayed Blue Badge.

Source: https://www.tpt.gov.uk/parking-grounds-of-appeal/ (Traffic Penalty Tribunal)
- Statutory grounds (the only grounds on which a TPT adjudicator can instruct an
  authority in England outside London or Wales to cancel a PCN):
  1. The contravention did not occur
  2. You did not own the vehicle when the alleged contravention occurred
  3. The vehicle was taken without the owner's consent
  4. The owner is a vehicle hire firm
  5. The penalty exceeded the amount that applied in the circumstances
  6. There has been a procedural impropriety by the authority
  7. The relevant Traffic Regulation Order (TRO) is invalid
  8. The PCN was served by post, but should not have been
  9. The penalty has already been paid
- Separate towed-away grounds list (8 items) captured on the same page.
- "Compelling reasons" produce a recommendation only: "The authority is not
  obliged to follow an adjudicator's recommendation".

Source: https://www.tpt.gov.uk/charge-certificates-and-orders-for-recovery/ (TPT)
- "A [charge certificate] increases the penalty charge owed by 50% and means you
  no longer have a right to make representations."
- Issued 28 days after an unactioned NtO / NoR / lost-appeal decision; "After
  receiving a Charge Certificate, you have 14 days to pay the PCN."
- Unpaid 14 days later: debt registered at the Traffic Enforcement Centre,
  Northampton County Court; "A fee of £8 (covering the debt registration fee) is
  added". Witness statement: 4 grounds, 21 days to apply.

Source: https://www.britishparking.co.uk/code-of-practice-and-compliance-monitoring (BPA)
- "The AOS is supported by the private parking single Code of Practice (current
  version 1.1 - 13 April 2026)... jointly created by the British Parking
  Association (BPA) and International Parking Community (IPC) and largely based
  on the Government's Private Parking Code of Practice."

Source: https://www.gov.uk/government/collections/private-parking-code-of-practice-2026 (GOV.UK)
- The Government Private Parking Code of Practice "was laid before Parliament on
  20 October 2026" (statutory duty under the Parking (Code of Practice) Act
  2019); Private Parking Certification Scheme recognised by UKAS from September
  2026. The desk treats the BPA/IPC joint code v1.1 as the operational code for
  POPLA/IAS assessor decisions, with the Government Code and Appeals Charter
  noted as the incoming statutory layer subject to transitional arrangements.
