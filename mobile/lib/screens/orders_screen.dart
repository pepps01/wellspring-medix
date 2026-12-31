import 'package:flutter/material.dart';

import '../models.dart';
import '../state/app_state.dart';
import 'order_detail_screen.dart';
import 'sign_in_screen.dart';

class OrdersScreen extends StatefulWidget {
  const OrdersScreen({super.key});

  @override
  State<OrdersScreen> createState() => _OrdersScreenState();
}

class _OrdersScreenState extends State<OrdersScreen> {
  late Future<List<Order>> _orders = appState.api.myOrders();

  Future<void> _refresh() async {
    setState(() => _orders = appState.api.myOrders());
    await _orders;
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: appState,
      builder: (context, _) {
        return Scaffold(
          appBar: AppBar(title: const Text('My orders')),
          body: !appState.signedIn
              ? Center(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Text('Sign in to see your orders.'),
                      const SizedBox(height: 12),
                      FilledButton(
                        onPressed: () async {
                          final ok = await Navigator.of(context).push<bool>(MaterialPageRoute(builder: (_) => const SignInScreen()));
                          if (ok == true && mounted) _refresh();
                        },
                        child: const Text('Sign in'),
                      ),
                    ],
                  ),
                )
              : RefreshIndicator(
                  onRefresh: _refresh,
                  child: FutureBuilder<List<Order>>(
                    future: _orders,
                    builder: (context, snap) {
                      if (snap.connectionState != ConnectionState.done) {
                        return const Center(child: CircularProgressIndicator());
                      }
                      if (snap.hasError) {
                        return ListView(children: [Padding(padding: const EdgeInsets.all(32), child: Text('${snap.error}'))]);
                      }
                      final orders = snap.data!;
                      if (orders.isEmpty) {
                        return ListView(children: const [
                          Padding(padding: EdgeInsets.all(32), child: Text("You haven't placed an order yet.", textAlign: TextAlign.center)),
                        ]);
                      }
                      return ListView.separated(
                        padding: const EdgeInsets.all(12),
                        itemCount: orders.length,
                        separatorBuilder: (_, _) => const SizedBox(height: 8),
                        itemBuilder: (context, i) {
                          final o = orders[i];
                          return Card(
                            child: ListTile(
                              title: Text('#${o.reference}'),
                              subtitle: Text('${o.statusLabel}${o.canPayOnline ? ' · Payment due' : ''}'),
                              trailing: Text(naira(o.totalKobo)),
                              onTap: () => Navigator.of(context).push(
                                MaterialPageRoute(builder: (_) => OrderDetailScreen(orderId: o.id)),
                              ),
                            ),
                          );
                        },
                      );
                    },
                  ),
                ),
        );
      },
    );
  }
}
