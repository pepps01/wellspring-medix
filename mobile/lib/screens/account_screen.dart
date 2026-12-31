import 'package:flutter/material.dart';

import '../state/app_state.dart';
import 'orders_screen.dart';
import 'sign_in_screen.dart';

class AccountScreen extends StatelessWidget {
  const AccountScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: appState,
      builder: (context, _) {
        return Scaffold(
          appBar: AppBar(title: const Text('Account')),
          body: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              if (appState.signedIn) ...[
                Text(
                  appState.firstName == null ? 'Signed in' : 'Hello, ${appState.firstName}',
                  style: Theme.of(context).textTheme.titleLarge,
                ),
                const SizedBox(height: 16),
                ListTile(
                  leading: const Icon(Icons.receipt_long_outlined),
                  title: const Text('My orders'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const OrdersScreen())),
                ),
                const SizedBox(height: 16),
                OutlinedButton(onPressed: appState.forgetSession, child: const Text('Sign out')),
              ] else ...[
                const Text('Sign in to check out, pay online and track your orders.'),
                const SizedBox(height: 16),
                FilledButton(
                  onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const SignInScreen())),
                  child: const Text('Sign in'),
                ),
              ],
              const SizedBox(height: 32),
              const Text('Wellspring-Medix Pharmacy'),
              const Text('11b Brown Rd, Aguda, Surulere, Lagos 101241'),
              const Text('Open 8am – 9pm · +234 812 926 5836'),
            ],
          ),
        );
      },
    );
  }
}
