/* =========================================================
   ĐỀ THI – chỉ chứa văn bản nguồn (KHÔNG chứa đáp án).
   Đáp án nằm trong apps-script/Code.gs (máy chủ) và
   js/demo-key.js (chỉ dùng cho chế độ chạy thử).
   ========================================================= */
window.EXAM = {
  id: "W2-GEOGRAPHY",
  title: "Week 2 – Geography: Vietnam",
  subtitle: "Translation Practice (Biên dịch tiếng Anh nâng cao)",
  durationMin: 150,
  texts: [
    {
      id: "T1",
      title: "Text 1: Translate the text into English",
      direction: "vi-en",
      segments: [
        { id: "T1-01", heading: "Giới thiệu về Đất nước Việt Nam",
          text: "Diện tích: 331.114 km²\nDân số: 80.902.400 người (2003)\nThủ đô: Hà Nội\nDân tộc: 87% Việt, 11% thiểu số, 2% Hoa\nNgôn ngữ: Tiếng Việt\nTôn giáo: Phật giáo, Nho giáo, và Thiên Chúa giáo v.v..\nGDP: 33,7 tỷ đô-la Mỹ (2003)\nGDP bình quân đầu người: 485 đô-la Mỹ (2003)\nMặt hàng xuất khẩu chính (2003): dầu thô, dệt may, hải sản, giầy dép, lúa gạo, cà phê v.v...\nMặt hàng nhập khẩu chính (2003): xăng dầu, dệt, thép v.v…" },
        { id: "T1-02", heading: "Vị trí địa lý",
          text: "Việt Nam là một nước nằm ở phía đông bán đảo Đông Dương có tổng diện tích là 331.114 km², phía bắc tiếp giáp Trung Quốc, phía tây tiếp giáp Lào và Campuchia, phía đông tiếp giáp Biển Đông, phía đông và nam tiếp giáp Thái Bình Dương." },
        { id: "T1-03",
          text: "Ở vị trí này, Việt Nam là một đầu mối giao thông quan trọng giữa Ấn Độ Dương và Thái Bình Dương." },
        { id: "T1-04", heading: "Khí hậu và tài nguyên",
          text: "Đặc trưng của khí hậu Việt Nam là gió mùa, có số ngày nắng, lượng mưa, và độ ẩm cao. Mặc dù nằm ở vùng khí hậu nhiệt đới và cận nhiệt đới, Việt Nam có khí hậu đa dạng do sự khác biệt về kinh tuyến và vĩ tuyến." },
        { id: "T1-05",
          text: "Mùa đông có thể sẽ rất lạnh ở miền bắc, trong khi đó ở miền nam lại có nhiệt độ vùng cận xích đạo, ấm áp quanh năm." },
        { id: "T1-06",
          text: "Việt Nam có nhiều nguồn tài nguyên khoáng sản. Nằm sâu trong lòng đất là những loại đá quý hiếm, than, và nhiều loại khoáng sản có giá trị như thiếc, kẽm, bạc, vàng, và antimon. Cả trong đất liền cũng như ngoài biển khơi đều có dầu và khí đốt với trữ lượng rất lớn." },
        { id: "T1-07", heading: "Con người và ngôn ngữ",
          text: "Việt Nam có trên 80 triệu dân với 54 dân tộc khác nhau. Người Việt (hay Kinh) chiếm 80% dân số. Tiếng Việt là ngôn ngữ chính thống ở Việt Nam đồng thời là phương tiện để gắn kết cho một cộng đồng vững mạnh. Nhiều tiếng nước ngoài như tiếng Anh, Pháp, Nga, Trung, Đức được sử dụng trong giao dịch quốc tế." },
        { id: "T1-08", heading: "Kinh tế",
          text: "Công cuộc Đổi mới khởi xướng từ năm 1986 đã đưa đến nhiều thắng lợi to lớn và thành tựu đáng kể trong nền kinh tế của Việt Nam. Kinh tế tăng trưởng, đời sống của người dân Việt Nam đã được nâng cao một cách đáng kể. Năm 1995 Việt Nam đã chính thức gia nhập Hiệp hội các Quốc gia Đông Nam Châu Á (ASEAN). Đó là một điều kiện thuận lợi để phát triển kinh tế và hội nhập vào khu vực và thế giới." },
        { id: "T1-09",
          text: "Hiện nay, kinh tế Việt Nam phát triển trên nhiều lĩnh vực, từ xuất khẩu cho đến thu hút đầu tư nước ngoài, thu hút khách du lịch quốc tế. Sản xuất công nghiệp, nông nghiệp tiếp tục duy trì tỷ lệ tăng trưởng cao và đi dần vào thế ổn định." },
        { id: "T1-10",
          text: "Theo báo cáo mới nhất của Ngân hàng Thế giới (công bố ngày 9/11/2004), tăng trưởng kinh tế của Việt Nam năm 2004 dự báo đạt 7,2%, đứng thứ 4 trên thế giới." },
        { id: "T1-11", heading: "Hệ thống hành chính",
          text: "Việt Nam là quốc gia theo chế độ Xã hội Chủ nghĩa do Đảng Cộng sản Việt Nam lãnh đạo, hoà bình và ổn định. Quốc hội là cơ quan quyền lực cao nhất, có quyền lựa chọn ra Chủ tịch nước và Thủ tướng Chính phủ. Chính phủ gồm có các Bộ và Cơ quan ngang Bộ." },
        { id: "T1-12",
          text: "Về đơn vị hành chính, Việt Nam có 64 tỉnh thành. Uỷ ban Nhân dân và Hội đồng Nhân dân các cấp là cơ quan quản lý nhà nước ở các tỉnh thành và các đơn vị hành chính thấp hơn." }
      ]
    },
    {
      id: "T2",
      title: "Text 2: Translate the text into Vietnamese",
      direction: "en-vi",
      segments: [
        { id: "T2-01", text: "Vietnam is shaped in a long \"S\" stretching for 1000 miles from China in the north to the Gulf of Thailand in the south." },
        { id: "T2-02", text: "The country's land area including water is about 127,000 square miles which makes it slightly larger than Italy or a bit smaller than Japan." },
        { id: "T2-03", text: "It is broad in the north and south and narrow in the center, where at one point, it is only 31 miles wide; Vietnamese often describe their country as resembling a bamboo pole supporting a basket of rice on each end since." },
        { id: "T2-04", text: "This image can also be seen as a metaphor for the demography of Vietnam with the heavily populated, grain producing areas located in the north in the Red River Delta and in the south in the Mekong Delta with a thin, less productive and less densely inhabited coastal region linking them." },
        { id: "T2-05", text: "Vietnam has 2144 miles of coastline and 2372 miles of land borders: 966 miles shared with Laos, 796 miles with China, and 610 miles with Cambodia." },
        { id: "T2-06", text: "Vietnam is a country of tropical lowlands, hills, and densely forested highlands, with level land covering no more than 20 percent of the area." },
        { id: "T2-07", text: "Three quarters of Vietnam is made up of mountains and hills. In the north, there is the Hoang Lien Mountains which contains the highest point in Vietnam, Fan Si Pan, extending 10,312 feet into the sky." },
        { id: "T2-08", text: "The country can be divided into four geographical regions: the highlands and the Red River Delta in the north, the Truong Son Mountains from the Central Highlands running almost the full length of Vietnam along its borders with Laos and Cambodia, the coastal lowlands, and the Mekong River Delta in the south." },
        { id: "T2-09", text: "The Red River and the Mekong River are navigable in their entirety and are considered to be the two major rivers in Vietnam." },
        { id: "T2-10", text: "To help prevent flooding in their deltas, a system of dikes and canals have been built which confines the rivers to their paths." },
        { id: "T2-11", text: "However, silt carried by the Red River and its tributaries has raised the level of the river beds above that of the surrounding plains and breaks in the levees result in disastrous flooding every year during the Monsoon season." }
      ]
    }
  ]
};
