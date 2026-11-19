using System;
using System.Collections.Generic;
using UnityEngine;

namespace BrewAndDream.Core
{
    [CreateAssetMenu(fileName = "ReviewTemplateLibrarySO", menuName = "BrewAndDream/ScriptableObjects/Review Template Library")]
    public class ReviewTemplateLibrarySO : ScriptableObject
    {
        public List<string> fiveStarTemplates = new List<string>
        {
            "Quán pha cực ngon! Đặc biệt thích {praise}.",
            "Hương vị chuẩn gu, không gian ấm cúng. Điểm 10 chất lượng!",
            "10/10 không có nhưng! Chắc chắn sẽ dẫn bạn bè ghé lại quán."
        };

        public List<string> fourStarTemplates = new List<string>
        {
            "Khá ổn áp, đồ uống vừa miệng. Sẽ quay lại.",
            "Nước ngon, phục vụ ổn, chỉ cần chú ý {complaint} một chút là hoàn hảo."
        };

        public List<string> threeStarTemplates = new List<string>
        {
            "Tạm được, trải nghiệm ở mức trung bình.",
            "Uống cũng được nhưng {complaint} cần cải thiện hơn."
        };

        public List<string> lowStarTemplates = new List<string>
        {
            "Khá thất vọng, {complaint} tệ quá!",
            "Không hợp gu chút nào, chờ lâu mà đồ uống lại không ưng ý.",
            "Rất tệ, {complaint} làm mình mất hứng hoàn toàn. Sẽ không ghé lại!"
        };
    }
}

