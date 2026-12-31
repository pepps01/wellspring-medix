import 'package:flutter/material.dart';

import '../models.dart';
import '../state/app_state.dart';
import 'checkout_screen.dart';

class CartScreen extends StatelessWidget {
  const CartScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: appState,
      builder: (context, _) {
        return Scaffold(
          appBar: AppBar(title: const Text('Your cart')),
          body: appState.cartEmpty
              ? const Center(child: Padding(padding: EdgeInsets.all(32), child: Text('Nothing here yet. Add products from the shop.')))
              : ListView(
                  padding: const EdgeInsets.all(16),
                  children: [
                    for (final item in appState.cartItems)
                      Card(
                        child: ListTile(
                          title: Text(item.product.name),
                          subtitle: Text('${naira(item.product.priceKobo)} each'),
                          trailing: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              IconButton(
                                tooltip: 'Remove one',
                                onPressed: () => appState.remove(item.product),
                                icon: const Icon(Icons.remove_circle_outline),
                              ),
                              Text('${item.quantity}'),
                              IconButton(
                                tooltip: 'Add one more',
                                onPressed: item.quantity >= AppState.maxPerItem ? null : () => appState.add(item.product),
                                icon: const Icon(Icons.add_circle_outline),
                              ),
                            ],
                          ),
                        ),
                      ),
                    const Divider(height: 32),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text('Subtotal', style: TextStyle(fontSize: 18)),
                        Text(naira(appState.subtotalKobo), style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
                      ],
                    ),
                    const SizedBox(height: 4),
                    const Text('Pay on pickup or delivery, or pay now by card or bank transfer.'),
                    const SizedBox(height: 16),
                    FilledButton(
                      onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const CheckoutScreen())),
                      child: const Padding(padding: EdgeInsets.symmetric(vertical: 12), child: Text('Checkout')),
                    ),
                    TextButton(onPressed: appState.clearCart, child: const Text('Empty cart')),
                  ],
                ),
        );
      },
    );
  }
}
