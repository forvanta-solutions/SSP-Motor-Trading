# Role-based permissions

Source: [Requirements](REQUIREMENTS.md) and diagrams 04–17, 23–25. Deny by default. Y = authorized subject to state and conditions; O = own/assigned only; U = upload only; P = proposed scope requiring review; dash = not authorized by current baseline. Admin technical duties do not grant unrestricted business data. CEO business authority does not bypass financial invariants.

| Action | Admin | CEO | Manager | Staff | Representative |
|---|---|---|---|---|---|
| Invite non-Admin / manage account | Y | — | — | — | — |
| Technical/security dashboard | Y | — | — | — | — |
| Own profile/session | Y | Y | Y | Y | Y |
| Business dashboard | non-sensitive | Y | Y | operational | O |
| Register/edit/publish vehicle | — | Y | — | Y | — |
| View operational inventory | — | Y | Y | Y | O |
| Set/approve price | — | Y | — | — | — |
| Propose price | — | Y | Y | — | — |
| Register/link customer | — | Y | Y | Y | — |
| View sensitive customer ID | — | Y | Y | — | — |
| Submit customer ID | — | Y | Y | U | — |
| Archive customer / restore | — | Y | archive | — | — |
| Handle enquiry/appointment | — | Y | Y | Y | — |
| Convert public import request | — | Y | — | Y | — |
| Create reservation | — | Y | Y | Y | — |
| Extend/cancel/convert reservation | — | Y | Y | — | — |
| Create quotation | — | Y | Y | Y | — |
| Approve quotation | — | Y | Y | — | — |
| Create/update import | — | Y | — | Y | — |
| Approve import/BL/final price | — | Y | — | — | — |
| Hold/resume/cancel/release import | — | Y | — | — | — |
| Create sale draft / confirm sale | — | Y | Y | — | — |
| Approve Manager-created sale | — | Y | — | — | — |
| Cancel ordinary draft | — | Y | Y | — | — |
| Authorize confirmed cancellation / price revision | — | Y | — | — | — |
| Approve import payment transfer | — | Y | — | — | — |
| Record payment | — | Y | Y | — | — |
| Verify/reject payment | — | Y | Y* | — | — |
| Authorize/verify refund or correction | — | Y | — | — | — |
| View payment financial details | — | Y | Y | — | — |
| Prepare/submit handover | — | Y | Y | Y | — |
| Review handover | — | Y | Y | — | — |
| Approve Manager finalization / cancel attempt | — | Y | — | — | — |
| Finalize handover | — | Y | Y* | — | — |
| Configure commission policy / approve payout | — | Y | — | — | — |
| Assign/change sale Representative before handover, with audit reason | — | Y | Y | — | — |
| Record/verify payout | — | Y | Y* | — | — |
| View commission details | — | Y | Y | — | O |
| View representative leaderboard | — | Y | Y | — | Y |
| Manage public CMS content | — | Y | P | P | — |
| Approve privacy/terms | — | Y | — | — | — |
| Authorize destructive recovery | — | Y | — | — | — |
| Record/verify Representative recovery repayment | — | Y | — | — | — |

* Manager cannot verify own payment or payout; CEO approval required for Manager finalizing handover. CEO may verify own payment/payout. No handover override for anyone. Manager financial and operational access remains within authorized records. Staff preparation does not grant sensitive financial/ID access. Representative sees only own assigned sales/commission and permitted leaderboard fields, not customer ID or broad financial records.

## Customer PDFs

| Document | CEO | Manager | Staff | Admin / Rep |
|---|---|---|---|---|
| Approved quotation | Y | Y | P (approved only) | — |
| Import/sales agreement | Y | Y (authorized sales) | P (import preparation only) | — |
| Payment statement | Y | Y | — | — |
| Sales invoice | Y | Y | — | — |
| Completed handover acknowledgement | Y | Y | P (completed only) | — |
| Verified refund voucher | Y | Y (read authorized record) | — | — |

Proposed PDF field-level rules must be reviewed before enabling Staff access. Payment statement manual download only. Authorize generation and retrieval separately; historical files follow current record permissions. No public document downloads via import tracking.

## Conditional checks

- Admin cannot create another Admin; exactly one CEO; invitation/reset expiry and account activation enforced.
- CEO/Manager sensitive ID retrieval only; Staff upload endpoint must not return a retrieval URL. Public pages use sanitized projections.
- Approval records bind to specific entity/version; material changes invalidate stale approval. Reject with reason where required.
- Reservation no deposit/approval; current approved price at conversion. No concurrent allocation.
- Manager verification of own payment/payout denied at API and service layers. Cheques clear before verify. Verified payment immutable.
- Import purchase requires full verified advance; sale confirmation needs signed agreement, arrival/clearance and eligible import transfer.
- Handover finalization checks all mandatory conditions including exact zero balance and required verified stages atomically. CEO cannot waive.
- Audit actor, role, entity, event, time, reason and version; avoid storing sensitive values unnecessarily. Test denied requests even if UI hides actions.

## Open

Exact CMS editing delegation, Staff PDF visibility and technical bootstrap/operator recovery access require review. Do not infer permission from role hierarchy.
