import 'package:flutter/material.dart';

import 'app.dart';
import 'core/config/app_env.dart';
import 'core/firebase/firebase_service.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await AppEnv.load();
  await FirebaseService.instance.initialize();
  runApp(const AccessPilotApp());
}
