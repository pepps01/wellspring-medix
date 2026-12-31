import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../models.dart';
import '../state/app_state.dart';

class OrderDetailScreen extends StatefulWidget {
  const OrderDetailScreen({super.key, required this.orderId});

  final String orderId;

  @override
  State<OrderDetailScreen> createState() => _OrderDetailScreenState();
}

class _OrderDetailScreenState extends State<OrderDetailScreen> {
  late Future<Order> _order = appState.api.order(widget.orderId);
  bool _busy = false;
  String? _error;

  void _reload({bool confirmPayment = false}) {
    setState(() {
      _error = null;
      _order = confirmPayment ? appState.api.verifyPayment(widget.orderId) : appState.api.order(widget.orderId);
    });
  }

  Future<void> _payNow() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final url = await appState.api.startPayment(widget.orderId);
      await launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
    } on ApiException catch (e) {
      setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      appBar: AppBar(title: const Text('Order')),
      body: FutureBuilder<Order>(
        future: _order,
        builder: (context, snap) {
          if (snap.connectionState != ConnectionState.done) {
            return const Center(child: CircularProgressIndicator());
          }
          if (snap.hasError) return Center(child: Text('${snap.error}'));
          final o = snap.data!;
          return ListView(
            padding: const EdgeInsets.all(16),
            children: [
              Text(o.statusLabel, style: theme.textTheme.labelLarge?.copyWith(color: theme.colorScheme.primary)),
              const SizedBox(height: 4),
              Text('Order #${o.reference}', style: theme.textTheme.headlineSmall),
              Text('Placed ${o.createdAt.toString().split('.').first}', style: theme.textTheme.bodySmall),
              const SizedBox(height: 16),
              for (final item in o.items)
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  title: Text(item.name),
                  subtitle: Text('× ${item.quantity}'),
                  trailing: Text(naira(item.priceKobo * item.quantity)),
                ),
              const Divider(),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text('Total', style: TextStyle(fontSize: 18)),
                  Text(naira(o.totalKobo), style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
                ],
              ),
              const SizedBox(height: 12),
              if (o.isPaid && o.paymentMethod == 'paystack')
                const Card(child: ListTile(leading: Icon(Icons.check_circle_outline), title: Text('Payment received. Thank you!')))
              else if (o.canPayOnline) ...[
                Text('Payment is due. Pay now by card or bank transfer, or pay when you collect your order.'),
                const SizedBox(height: 8),
                FilledButton(
                  onPressed: _busy ? null : _payNow,
                  child: Padding(padding: const EdgeInsets.symmetric(vertical: 10), child: Text(_busy ? 'Opening payment…' : 'Pay now')),
                ),
                TextButton(onPressed: () => _reload(confirmPayment: true), child: const Text("I've already paid — check again")),
              ] else
                Text(o.isPaid ? 'Paid.' : 'Pay when you ${o.fulfilment == 'pickup' ? 'collect' : 'receive'} your order.'),
              if (_error != null) ...[
                const SizedBox(height: 8),
                Text(_error!, style: TextStyle(color: theme.colorScheme.error)),
              ],
              const Divider(height: 32),
              Text('Details', style: theme.textTheme.titleMedium),
              const SizedBox(height: 6),
              Text('Method: ${o.fulfilment == 'pickup' ? 'Pickup' : 'Delivery'}'),
              if (o.deliveryAddress != null) Text('Deliver to: ${o.deliveryAddress}'),
              Text('Name: ${o.contactName}'),
              Text('Phone: ${o.contactPhone}'),
              if (o.notes != null) Text('Notes: ${o.notes}'),
            ],
          );
        },
      ),
    );
  }
}
