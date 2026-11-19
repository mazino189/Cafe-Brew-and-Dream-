#if UNITY_EDITOR
using System;
using System.Collections.Generic;
using System.IO;
using UnityEditor;
using UnityEngine;
using BrewAndDream.Core.Enums;
using BrewAndDream.Core.Models;
using BrewAndDream.UnityBridge;

namespace BrewAndDream.EditorTools
{
    /// <summary>
    /// Script Editor tự động sinh đầy đủ 8 file ScriptableObject NPCPersonalitySO
    /// bám sát 100% bảng thông số cân bằng toán học Mục 5 của Dev Blueprint v2.
    /// Menu: Tools -> Brew & Dream -> Generate 8 NPC Personalities (.asset)
    /// </summary>
    public static class NPCPresetGenerator
    {
        [MenuItem("Tools/Brew & Dream/Generate 8 NPC Personalities (.asset)")]
        public static void GenerateAllNPCPresets()
        {
            string folderPath = "Assets/_Project/Data/NPCPersonalities";
            if (!Directory.Exists(folderPath))
            {
                Directory.CreateDirectory(folderPath);
            }

            // 1. Sinh viên cần Wifi (StudentNeedWifi)
            CreateOrUpdatePreset(folderPath, "NPC_StudentNeedWifi", so =>
            {
                so.archetypeId = "StudentNeedWifi";
                so.archetypeName = "Sinh viên cần Wifi & Ổ điện";
                so.archetypeType = NPCArchetype.StudentNeedWifi;
                so.personalityDescription = "Học sinh/sinh viên ngồi học bài, ngân sách eo hẹp, nhạy cảm giá cao, kiên nhẫn vừa phải.";
                so.idealWaitTimeSeconds = 35f;
                so.maxWaitTimeSeconds = 120f;
                so.waitDecayExponent = 1.3f;
                so.strictnessAlpha = 0.8f;
                so.satisfactionThreshold = 55f;
                so.expectedBudgetVND = 25000f;
                so.priceSensitivityBeta = 1.8f;
                so.preferredFlavor = new FlavorProfile(0.7f, 0.3f, 0.6f, 0.4f, 0.2f);
                so.tasteTolerance = 0.45f;
                so.weights = new EvaluationWeights { speedWeight = 0.15f, qualityWeight = 0.20f, attitudeWeight = 0.15f, hygieneWeight = 0.15f, ambianceWeight = 0.20f, priceWeight = 0.15f };
                so.socialType = SocialBehaviorType.OnlineReviewer;
                so.baseReviewProbability = 0.40f;
                so.reputationImpactMultiplier = 1.0f;
            });

            // 2. Dân văn phòng vội (BusyOfficeWorker)
            CreateOrUpdatePreset(folderPath, "NPC_BusyOfficeWorker", so =>
            {
                so.archetypeId = "BusyOfficeWorker";
                so.archetypeName = "Dân văn phòng vội vã";
                so.archetypeType = NPCArchetype.BusyOfficeWorker;
                so.personalityDescription = "Mua cà phê sáng mang đi, ưu tiên tốc độ số 1, sẵn sàng trả giá cao nếu phục vụ nhanh.";
                so.idealWaitTimeSeconds = 20f;
                so.maxWaitTimeSeconds = 60f;
                so.waitDecayExponent = 2.0f;
                so.strictnessAlpha = 1.3f;
                so.satisfactionThreshold = 65f;
                so.expectedBudgetVND = 40000f;
                so.priceSensitivityBeta = 0.6f;
                so.preferredFlavor = new FlavorProfile(0.4f, 0.8f, 0.3f, 0.8f, 0.1f);
                so.tasteTolerance = 0.30f;
                so.weights = new EvaluationWeights { speedWeight = 0.40f, qualityWeight = 0.25f, attitudeWeight = 0.15f, hygieneWeight = 0.10f, ambianceWeight = 0.05f, priceWeight = 0.05f };
                so.socialType = SocialBehaviorType.WordOfMouthSpreader;
                so.baseReviewProbability = 0.25f;
                so.reputationImpactMultiplier = 1.2f;
            });

            // 3. Bà cô khó tính (StrictAuntie)
            CreateOrUpdatePreset(folderPath, "NPC_StrictAuntie", so =>
            {
                so.archetypeId = "StrictAuntie";
                so.archetypeName = "Bà cô hàng xóm khó tính";
                so.archetypeType = NPCArchetype.StrictAuntie;
                so.personalityDescription = "Rất soi vệ sinh và thái độ chào hỏi, ghét ngọt gắt, dễ bực nếu quán bừa bộn.";
                so.idealWaitTimeSeconds = 40f;
                so.maxWaitTimeSeconds = 100f;
                so.waitDecayExponent = 1.6f;
                so.strictnessAlpha = 1.8f;
                so.satisfactionThreshold = 70f;
                so.expectedBudgetVND = 25000f;
                so.priceSensitivityBeta = 1.5f;
                so.preferredFlavor = new FlavorProfile(0.3f, 0.8f, 0.4f, 0.9f, 0.0f);
                so.tasteTolerance = 0.20f;
                so.weights = new EvaluationWeights { speedWeight = 0.10f, qualityWeight = 0.25f, attitudeWeight = 0.25f, hygieneWeight = 0.25f, ambianceWeight = 0.05f, priceWeight = 0.10f };
                so.socialType = SocialBehaviorType.WordOfMouthSpreader;
                so.baseReviewProbability = 0.60f;
                so.reputationImpactMultiplier = 2.0f;
            });

            // 4. Chuyên gia cà phê (CoffeeCritic)
            CreateOrUpdatePreset(folderPath, "NPC_CoffeeCritic", so =>
            {
                so.archetypeId = "CoffeeCritic";
                so.archetypeName = "Chuyên gia cà phê sành điệu";
                so.archetypeType = NPCArchetype.CoffeeCritic;
                so.personalityDescription = "Sành sỏi vị giác, chấm điểm cực gắt về tỷ lệ chiết xuất và nhiệt độ phục vụ.";
                so.idealWaitTimeSeconds = 30f;
                so.maxWaitTimeSeconds = 90f;
                so.waitDecayExponent = 1.2f;
                so.strictnessAlpha = 1.5f;
                so.satisfactionThreshold = 75f;
                so.expectedBudgetVND = 50000f;
                so.priceSensitivityBeta = 0.5f;
                so.preferredFlavor = new FlavorProfile(0.2f, 0.9f, 0.3f, 0.9f, 0.3f);
                so.tasteTolerance = 0.15f;
                so.weights = new EvaluationWeights { speedWeight = 0.10f, qualityWeight = 0.45f, attitudeWeight = 0.15f, hygieneWeight = 0.15f, ambianceWeight = 0.10f, priceWeight = 0.05f };
                so.socialType = SocialBehaviorType.OnlineReviewer;
                so.baseReviewProbability = 0.70f;
                so.reputationImpactMultiplier = 3.0f;
            });

            // 5. Cặp đôi hẹn hò (DatingCouple)
            CreateOrUpdatePreset(folderPath, "NPC_DatingCouple", so =>
            {
                so.archetypeId = "DatingCouple";
                so.archetypeName = "Cặp đôi hẹn hò";
                so.archetypeType = NPCArchetype.DatingCouple;
                so.personalityDescription = "Đi đôi, chú trọng không gian check-in lãng mạn, nhạc nhẹ nhàng, kiên nhẫn cao.";
                so.idealWaitTimeSeconds = 45f;
                so.maxWaitTimeSeconds = 150f;
                so.waitDecayExponent = 1.1f;
                so.strictnessAlpha = 0.9f;
                so.satisfactionThreshold = 60f;
                so.expectedBudgetVND = 70000f;
                so.priceSensitivityBeta = 0.7f;
                so.preferredFlavor = new FlavorProfile(0.8f, 0.2f, 0.7f, 0.6f, 0.4f);
                so.tasteTolerance = 0.40f;
                so.weights = new EvaluationWeights { speedWeight = 0.10f, qualityWeight = 0.20f, attitudeWeight = 0.15f, hygieneWeight = 0.20f, ambianceWeight = 0.30f, priceWeight = 0.05f };
                so.socialType = SocialBehaviorType.OnlineReviewer;
                so.baseReviewProbability = 0.35f;
                so.reputationImpactMultiplier = 1.2f;
            });

            // 6. Blogger / TikToker Reviewer
            CreateOrUpdatePreset(folderPath, "NPC_BloggerTikToker", so =>
            {
                so.archetypeId = "BloggerTikToker";
                so.archetypeName = "Food Blogger / TikToker";
                so.archetypeType = NPCArchetype.BloggerTikToker;
                so.personalityDescription = "Thích món nước phân tầng đẹp mắt, không gian lên hình xinh, review có sức lan tỏa cực lớn.";
                so.idealWaitTimeSeconds = 35f;
                so.maxWaitTimeSeconds = 120f;
                so.waitDecayExponent = 1.4f;
                so.strictnessAlpha = 1.4f;
                so.satisfactionThreshold = 68f;
                so.expectedBudgetVND = 55000f;
                so.priceSensitivityBeta = 0.4f;
                so.preferredFlavor = new FlavorProfile(0.7f, 0.4f, 0.6f, 0.8f, 0.9f);
                so.tasteTolerance = 0.35f;
                so.weights = new EvaluationWeights { speedWeight = 0.10f, qualityWeight = 0.30f, attitudeWeight = 0.20f, hygieneWeight = 0.15f, ambianceWeight = 0.20f, priceWeight = 0.05f };
                so.socialType = SocialBehaviorType.OnlineReviewer;
                so.baseReviewProbability = 0.85f;
                so.reputationImpactMultiplier = 5.0f;
            });

            // 7. Khách quen thân thiện (FriendlyRegular)
            CreateOrUpdatePreset(folderPath, "NPC_FriendlyRegular", so =>
            {
                so.archetypeId = "FriendlyRegular";
                so.archetypeName = "Khách quen dễ thương";
                so.archetypeType = NPCArchetype.FriendlyRegular;
                so.personalityDescription = "Ủng hộ quán từ đầu, dễ tính, thích trò chuyện chào hỏi với chủ quán.";
                so.idealWaitTimeSeconds = 40f;
                so.maxWaitTimeSeconds = 160f;
                so.waitDecayExponent = 1.0f;
                so.strictnessAlpha = 0.7f;
                so.satisfactionThreshold = 50f;
                so.expectedBudgetVND = 35000f;
                so.priceSensitivityBeta = 0.8f;
                so.preferredFlavor = new FlavorProfile(0.6f, 0.6f, 0.5f, 0.7f, 0.1f);
                so.tasteTolerance = 0.50f;
                so.weights = new EvaluationWeights { speedWeight = 0.15f, qualityWeight = 0.20f, attitudeWeight = 0.35f, hygieneWeight = 0.10f, ambianceWeight = 0.10f, priceWeight = 0.10f };
                so.socialType = SocialBehaviorType.WordOfMouthSpreader;
                so.baseReviewProbability = 0.45f;
                so.reputationImpactMultiplier = 1.5f;
            });

            // 8. Khách kiếm chuyện (Troublemaker)
            CreateOrUpdatePreset(folderPath, "NPC_Troublemaker", so =>
            {
                so.archetypeId = "Troublemaker";
                so.archetypeName = "Khách hàng khó chịu / Kiếm chuyện";
                so.archetypeType = NPCArchetype.Troublemaker;
                so.personalityDescription = "Rất thiếu kiên nhẫn, dễ cáu gắt, đòi hỏi vô lý, dễ kích hoạt chuỗi drama bóc phốt.";
                so.idealWaitTimeSeconds = 15f;
                so.maxWaitTimeSeconds = 45f;
                so.waitDecayExponent = 2.5f;
                so.strictnessAlpha = 2.0f;
                so.satisfactionThreshold = 80f;
                so.expectedBudgetVND = 20000f;
                so.priceSensitivityBeta = 2.5f;
                so.preferredFlavor = new FlavorProfile(0.5f, 0.5f, 0.5f, 0.5f, 0.0f);
                so.tasteTolerance = 0.10f;
                so.weights = new EvaluationWeights { speedWeight = 0.35f, qualityWeight = 0.15f, attitudeWeight = 0.25f, hygieneWeight = 0.10f, ambianceWeight = 0.05f, priceWeight = 0.10f };
                so.socialType = SocialBehaviorType.OnlineReviewer;
                so.baseReviewProbability = 0.95f;
                so.reputationImpactMultiplier = 3.5f;
            });

            AssetDatabase.SaveAssets();
            AssetDatabase.Refresh();
            Debug.Log("[Brew & Dream] >> ĐÃ TỰ ĐỘNG SINH/CẬP NHẬT THÀNH CÔNG ĐẦY ĐỦ 8 FILE NPC PERSONALITY SO!");
        }

        private static void CreateOrUpdatePreset(string folder, string fileName, Action<NPCPersonalitySO> configure)
        {
            string assetPath = $"{folder}/{fileName}.asset";
            var target = AssetDatabase.LoadAssetAtPath<NPCPersonalitySO>(assetPath);
            bool isNew = (target == null);

            if (isNew)
            {
                target = ScriptableObject.CreateInstance<NPCPersonalitySO>();
                target.name = fileName;
                configure(target);
                AssetDatabase.CreateAsset(target, assetPath);
            }
            else
            {
                target.name = fileName;
                configure(target);
                EditorUtility.SetDirty(target);
            }
        }
    }
}
#endif
