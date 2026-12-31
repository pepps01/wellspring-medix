import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../models.dart';
import '../state/app_state.dart';
import 'order_detail_screen.dart';
import 'sign_in_screen.dart';

class CheckoutScreen extends StatefulWidget {
  const CheckoutScreen({super.key});

  @override
  State<CheckoutScreen> createState() => _CheckoutScreenState();
}

class _CheckoutScreenState extends State<CheckoutScreen> {
  final _name = TextEditingController(text: appState.firstName ?? '');
  final _phone = TextEditingController();
  final _email = TextEditingController();
  final _address = TextEditingController();
  final _notes = TextEditingController();
  String _fulfilment = 'pickup';
  String _payment = 'on_fulfilment';
  bool _busy = false;
  String? _error;
  late final Future<List<String>> _methods = appState.api.paymentMethods();

  @override
  void dispose() {
    for (final c in [_name, _phone, _email, _address, _notes]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _signIn() async {
    final ok = await Navigator.of(context).push<bool>(MaterialPageRoute(builder: (_) => const SignInScreen()));
    if (ok == true && mounted) setState(() {});
  }

  Future<void> _placeOrder() async {
    final name = _name.text.trim();
    final phone = _phone.text.trim();
    if (name.length < 2) return _fail('Enter your name.');
    if (phone.isEmpty) return _fail('Enter your phone number.');
    if (_fulfilment == 'delivery' && _address.text.trim().isEmpty) return _fail('Enter a delivery address.');
    if (_payment == 'paystack' && !_email.text.contains('@')) return _fail('Enter an email address for your payment receipt.');

    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final order = await appState.api.placeOrder({
        'items': [for (final i in appState.cartItems) {'sku': i.product.sku, 'quantity': i.quantity}],
        'fulfilment': _fulfilment,
        'paymentMethod': _payment,
        'contactName': name,
        'contactPhone': phone,
        if (_fulfilment == 'delivery') 'deliveryAddress': _address.text.trim(),
        if (_notes.text.trim().isNotEmpty) 'notes': _notes.text.trim(),
      });
      appState.clearCart();

      if (_payment == 'paystack') {
        try {
          final url = await appState.api.startPayment(order.id, email: _email.text.trim());
          await launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
        } on ApiException {
          // The order is saved and holds its stock; the order page offers Pay now.
        }
      }
      if (!mounted) return;
      Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => OrderDetailScreen(orderId: order.id)));
    } on ApiException catch (e) {
      _fail(e.message);
    }
  }

  void _fail(String message) {
    setState(() {
      _busy = false;
      _error = message;
    });
  }

  @override
  Widget build(BuildContext context) {
    if (!appState.signedIn) {
      return Scaffold(
        appBar: AppBar(title: const Text('Checkout')),
        body: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text('Sign in to check out.'),
              const SizedBox(height: 12),
              FilledButton(onPressed: _signIn, child: const Text('Sign in')),
            ],
          ),
        ),
      );
    }

    return Scaffold(
      appBar: AppBar(title: const Text('Checkout')),
      body: FutureBuilder<List<String>>(
        future: _methods,
        builder: (context, snap) {
          final paystackOn = (snap.data ?? const []).contains('paystack');
          return ListView(
            padding: const EdgeInsets.all(16),
            children: [
              Text('How would you like to get it?', style: Theme.of(context).textTheme.titleMedium),
              const SizedBox(height: 8),
              SegmentedButton<String>(
                segments: const [
                  ButtonSegment(value: 'pickup', label: Text('Pick up'), icon: Icon(Icons.storefront_outlined)),
                  ButtonSegment(value: 'delivery', label: Text('Delivery'), icon: Icon(Icons.local_shipping_outlined)),
                ],
                selected: {_fulfilment},
                onSelectionChanged: (s) => setState(() => _fulfilment = s.first),
              ),
              const SizedBox(height: 20),
              Text('How would you like to pay?', style: Theme.of(context).textTheme.titleMedium),
              const SizedBox(height: 8),
              RadioGroup<String>(
                groupValue: _payment,
                onChanged: (v) => setState(() => _payment = v ?? 'on_fulfilment'),
                child: Column(
                  children: [
                    const RadioListTile<String>(
                      value: 'on_fulfilment',
                      title: Text('Pay on pickup or delivery'),
                    ),
                    if (paystackOn)
                      const RadioListTile<String>(
                        value: 'paystack',
                        title: Text('Pay now by card or bank transfer'),
                        subtitle: Text('Secured by Paystack'),
                      ),
                  ],
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _name,
                decoration: const InputDecoration(labelText: 'Your name', border: OutlineInputBorder()),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _phone,
                keyboardType: TextInputType.phone,
                decoration: const InputDecoration(labelText: 'Phone number', border: OutlineInputBorder()),
              ),
              if (_payment == 'paystack') ...[
                const SizedBox(height: 12),
                TextField(
                  controller: _email,
                  keyboardType: TextInputType.emailAddress,
                  decoration: const InputDecoration(labelText: 'Email for your receipt', border: OutlineInputBorder()),
                ),
              ],
              if (_fulfilment == 'delivery') ...[
                const SizedBox(height: 12),
                TextField(
                  controller: _address,
                  maxLines: 3,
                  decoration: const InputDecoration(labelText: 'Delivery address', border: OutlineInputBorder()),
                ),
              ],
              const SizedBox(height: 12),
              TextField(
                controller: _notes,
                maxLines: 2,
                decoration: const InputDecoration(labelText: 'Notes for the pharmacist (optional)', border: OutlineInputBorder()),
              ),
              const SizedBox(height: 16),
              Text('Total ${naira(appState.subtotalKobo)}', style: Theme.of(context).textTheme.titleLarge),
              if (_error != null) ...[
                const SizedBox(height: 8),
                Text(_error!, style: TextStyle(color: Theme.of(context).colorScheme.error)),
              ],
              const SizedBox(height: 12),
              FilledButton(
                onPressed: _busy || appState.cartEmpty ? null : _placeOrder,
                child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  child: Text(_busy
                      ? 'Placing your order…'
                      : _payment == 'paystack'
                          ? 'Continue to payment'
                          : 'Place order'),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}
