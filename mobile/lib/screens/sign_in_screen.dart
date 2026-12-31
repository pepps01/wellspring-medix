import 'package:flutter/material.dart';

import '../models.dart';
import '../state/app_state.dart';

/// Signs in with a one-time code sent to an email address or phone number.
/// Pops with `true` once the customer is signed in.
class SignInScreen extends StatefulWidget {
  const SignInScreen({super.key});

  @override
  State<SignInScreen> createState() => _SignInScreenState();
}

class _SignInScreenState extends State<SignInScreen> {
  final _contact = TextEditingController();
  final _code = TextEditingController();
  bool _codeSent = false;
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _contact.dispose();
    _code.dispose();
    super.dispose();
  }

  Future<void> _run(Future<void> Function() action) async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await action();
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _sendCode() => _run(() async {
        if (_contact.text.trim().isEmpty) throw ApiException('Enter your email address or phone number.');
        await appState.api.requestCode(_contact.text);
        if (mounted) setState(() => _codeSent = true);
      });

  Future<void> _verify() => _run(() async {
        if (_code.text.replaceAll(RegExp(r'\s'), '').length != 6) {
          throw ApiException('Enter the 6-digit code.');
        }
        final session = await appState.api.verifyCode(_contact.text, _code.text);
        await appState.rememberSession(session.token, session.firstName);
        if (mounted) Navigator.of(context).pop(true);
      });

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Sign in')),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          Text(
            _codeSent ? 'Enter the code we sent you' : 'Sign in to check out and track your orders.',
            style: Theme.of(context).textTheme.titleMedium,
          ),
          const SizedBox(height: 16),
          TextField(
            controller: _contact,
            enabled: !_codeSent && !_busy,
            keyboardType: TextInputType.emailAddress,
            decoration: const InputDecoration(labelText: 'Email or phone number', border: OutlineInputBorder()),
          ),
          if (_codeSent) ...[
            const SizedBox(height: 12),
            TextField(
              controller: _code,
              enabled: !_busy,
              keyboardType: TextInputType.number,
              maxLength: 6,
              decoration: const InputDecoration(labelText: '6-digit code', border: OutlineInputBorder()),
            ),
          ],
          if (_error != null) ...[
            const SizedBox(height: 12),
            Text(_error!, style: TextStyle(color: Theme.of(context).colorScheme.error)),
          ],
          const SizedBox(height: 16),
          FilledButton(
            onPressed: _busy ? null : (_codeSent ? _verify : _sendCode),
            child: Text(_busy ? 'Please wait…' : (_codeSent ? 'Sign in' : 'Send code')),
          ),
          if (_codeSent)
            TextButton(
              onPressed: _busy ? null : () => setState(() => _codeSent = false),
              child: const Text('Use a different email or phone'),
            ),
        ],
      ),
    );
  }
}
