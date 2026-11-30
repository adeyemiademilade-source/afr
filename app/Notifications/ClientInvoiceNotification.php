<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\AnonymousNotifiable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Invoice email an admin sends for services they added to a client's account
 * (Admin > Clients > client > Send invoice). Itemised per order, with VAT,
 * the total due, and the two ways to pay: online from My Orders, or by bank
 * transfer to the company account when one is configured.
 *
 * Once the money is recorded the client gets PaymentConfirmedNotification
 * with the PDF invoice/receipt attached — this one is the request to pay.
 */
class ClientInvoiceNotification extends Notification implements ShouldQueue
{
    use Queueable;

    /**
     * @param  array<int, array{reference: string, name: string, amount: float, vat: float, total: float}>  $lines
     * @param  array{subtotal: float, vat: float, total: float, due: float, paid: float}  $totals
     * @param  array<int, array<string, mixed>>|null  $groups  one block per order / bundle; a bundle lists its services and prices under it
     */
    public function __construct(
        public string $reference,
        public array $lines,
        public array $totals,
        public ?string $note = null,
        public ?array $groups = null,
    ) {
    }

    /**
     * @return array<int, string>
     */
    public function via(mixed $notifiable): array
    {
        // A client with no login yet (an orphaned CRM record) is mailed on
        // demand; only a real user has an in-app inbox.
        return $notifiable instanceof AnonymousNotifiable ? ['mail'] : ['mail', 'database'];
    }

    public function toMail(mixed $notifiable): MailMessage
    {
        $money = fn (float $n): string => '₦'.number_format($n, 2);
        $name = $notifiable->name ?? null;

        $mail = (new MailMessage)
            ->subject("Invoice {$this->reference} from ".config('app.name'))
            ->greeting('Hi '.($name ?: 'there').',')
            ->line('Here is the invoice for the services our team has added to your account.');

        if (! empty($this->groups)) {
            foreach ($this->groups as $group) {
                if (! $group['bundle']) {
                    $item = $group['items'][0] ?? null;
                    $mail->line('• '.$group['title'].' ('.$group['reference'].') — '.$money($item['amount'] ?? $group['subtotal']));

                    continue;
                }

                // A bundle: every service under it with its own price, then
                // the bundle's subtotal / VAT / total (it is paid as one).
                $mail->line('**'.$group['title'].' — bundle '.$group['reference'].'**');

                foreach ($group['items'] as $item) {
                    $mail->line('• '.$item['name'].' ('.$item['reference'].') — '.$money($item['amount']));
                }

                $mail->line('Bundle subtotal: '.$money($group['subtotal']));

                if ($group['vat'] > 0) {
                    $mail->line('VAT: '.$money($group['vat']));
                }

                $mail->line('**Bundle total: '.$money($group['total']).'**'.($group['paid'] > 0 ? ' (paid so far '.$money($group['paid']).', balance '.$money($group['due']).')' : ''));
            }
        } else {
            foreach ($this->lines as $line) {
                $mail->line('• '.$line['name'].' ('.$line['reference'].') — '.$money($line['amount']));
            }
        }

        $mail->line('**'.(empty($this->groups) || count($this->groups) < 2 ? 'Subtotal' : 'Invoice subtotal').':** '.$money($this->totals['subtotal']));

        if ($this->totals['vat'] > 0) {
            $mail->line('**VAT:** '.$money($this->totals['vat']));
        }

        if ($this->totals['paid'] > 0) {
            $mail->line('**Already paid:** '.$money($this->totals['paid']));
        }

        $mail->line('**Amount due:** '.$money($this->totals['due']));

        if (filled($this->note)) {
            $mail->line('Note from our team: '.$this->note);
        }

        $bank = (array) config('company.bank');

        if (filled($bank['name'] ?? null) && filled($bank['account_name'] ?? null) && filled($bank['account_number'] ?? null)) {
            $mail->line('**Pay by bank transfer:** '.$bank['name'].' · '.$bank['account_name'].' · '.$bank['account_number'].'. Please use the invoice number '.$this->reference.' as the payment reference.');
        }

        // The invoice page takes card and bank transfer, for a first payment and for a balance.
        return $mail
            ->action('View invoice & pay', route('portal.invoices.show', $this->reference))
            ->line('Open your invoice to pay online by card, or by bank transfer (you upload your proof of payment there). Once your payment is confirmed we will email you a receipt'.($this->totals['paid'] > 0 ? '.' : ', and our team will start work.'));
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(mixed $notifiable): array
    {
        return [
            'type' => 'client_invoice',
            'reference' => $this->reference,
            'total' => $this->totals['due'],
            'url' => route('portal.invoices.show', $this->reference),
        ];
    }
}
