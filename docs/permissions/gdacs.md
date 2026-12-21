# GDACS: permission to show their data

Record of our request to the Global Disaster Awareness and Coordination System (GDACS) and their answer, kept in case the use of their data is ever questioned. Decision on the news sources: #67.

## Summary

- **Allowed:** GDACS content and data are open and licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), unless specified otherwise for third-party or derived products. CC BY 4.0 also allows commercial use, so ads don't change this.
- **Required:** attribution as "GDACS" linked to www.gdacs.org, or "Global Disaster Awareness and Coordination System (GDACS)". CC BY 4.0 also requires saying when we changed the material, for example translated or shortened titles.
- **Not allowed:** the GDACS logo anywhere it could suggest their involvement or endorsement, such as a header or footer. It may be used only next to the attribution.
- **Caching:** no retention limits or caching requirements.
- **To keep in mind:** their API is under load and they may add stricter limits, with notice to registered users only. GDACS alerts aren't official warnings; their terms say so, and so must we.

## Our request

Sent on 19 December 2026 through the contact form on gdacs.org, by Yevhen Kolesnikov.

> **Subject:** Can I show GDACS alerts in a free weather app?
>
> Hello,
>
> I'm the developer of Skyhood, a free, open-source weather app (github.com/yevhen33/skyhood). It has a news page with important natural events around the world, and I'd like to add floods, droughts and wildfires from GDACS.
>
> For each event I would show the type, place, date and alert level, name GDACS as the source and link to the event's page on gdacs.org. Our server would fetch the data at most once every 15 minutes. The page already tells people that it is not an official warning service.
>
> I couldn't tell from your terms of use whether this is allowed. Is it OK with you, and how would you like to be credited? The app has no ads now. If I add them one day, would your answer be the same?
>
> Thank you,
> Yevhen Kolesnikov

## Their answer

Received on 21 December 2026 from EC-GDACS@ec.europa.eu, the GDACS MHEWS Team at the Joint Research Centre of the European Commission. The original email is kept in the owner's mailbox.

> Dear Yevhen,
>
> thanks for your interest in GDACS.
>
> The answers to your questions are provided in both FAQ and Terms of use, make sure to follow those directions:
>
> https://new.gdacs.org/faq
>
> https://www.gdacs.org/Documents/GDACS_Terms_of_use.pdf
>
> In case of any further doubts, feel free to write us back.
>
> Due to increasing burden on our APIs we are in monitoring mode and may implement stricter constraints on the use of APIs in the future. In such case, we'll provide notice in due time to registered users.
>
> Could you please tell us how did you find about GDACS? Feel free to send us screenshots of your application, we are always interested to learn more about the use of our data by users.
>
> Thanks and kind regards,
>
> --
> GDACS MHEWS Team
> Joint Research Centre of the European Commission
> European Crisis Management Laboratory (ECML)
> https://gdacs.org/

## The pages they referred to, as of 21 December 2026

Copied because the pages can change. Quotes are exact.

### [FAQ](https://new.gdacs.org/faq)

**Can I re-use or distribute GDACS data? What license covers them?**

> GDACS content and data are open and available free of charge, licensed under the Creative Commons Attribution 4.0 International (CC BY 4.0) unless specified otherwise. For more info on the license refer to Legal notice - European Commission. The only requirement for re-use of GDACS products is attribution (see below how). See also our Terms of use. GDACS logo may be used exclusively for attribution or reference to the source, but it cannot be used on headers, footers or anywhere it may suggest a direct involvement or any endorsement to the use of the data. GDACS levels icons are available for re-use freely without attribution.

**How do I cite or reference the use of GDACS data?**

> Cite as "Global Disaster Awareness and Coordination System (GDACS)" or, for a shorter format, "GDACS" hyperlinked to www.gdacs.org.

**Is GDACS free of charge?**

> Yes, GDACS is public and free to use for all. The GDACS data are licensed under CC 4.0, unless specified otherwise. In case of data re-use, we require our users to cite GDACS as source (see related question on how). See also the other Terms of use.

**Does GDACS have an API to access its data?**

> Yes, the API service is provided to access or download data (see the API guide), the list and specification are at link https://www.gdacs.org/gdacsapi/swagger/index.html under Events section: starting from the SEARCH method, the structure returned allows to obtain data at sublevel, for different hazard, by a dedicated link. There are no retention limits or caching requirements for the user.

**Does GDACS issue alerts or warnings for disasters?**

> GDACS has no mandate from national or international authorities to provide such service, but it provides automatic notifications to registered users who subscribe for them at the registration stage, for some hazards only. The service works by SMS and EMAIL according to the user's preferences, as set in the user account section dedicated to notifications. In addition the data is provided in real time by feed RSS, CAP, and through the API. See the Terms of use.

### [Terms of use](https://www.gdacs.org/Documents/GDACS_Terms_of_use.pdf)

The parts that bind us. The PDF had SHA-256 `970be7c9db83ab762b2223f5e53f3dd5262dfbb5a2f1d009fc2151f0ab73283d` on this date.

> 3\. GDACS notifications in the case of earthquakes, tsunamis and tropical cyclones are automatic, produced by algorithms and not reviewed by human experts before being issued. They may be subject to uncertainties and errors. The information and data contained in GDACS is provided "as is" without warranty of any kind, either express or implied, including, but not limited to, any implied warranty against infringement of merchantability, integration, satisfactory quality and fitness for a particular purpose.

> 4\. GDACS services are not meant to substitute nor to override any official information or alert message from local or national disaster management authorities. Only such delegated authorities, in all cases, have and retain the mandate to issue alert messages to the population, to order evacuation or adopt other life-protection measures. Expert assessment of the situation and response plans must always be carried out by competent decision-makers in designated positions of authority.

> 7\. The designations employed and the presentation of material on this website do not imply the expression of any opinion on the part of the Governing Board of GDACS concerning the legal status of any country, territory, area, city or area or of its authorities, or concerning the delimitation of its frontiers or boundaries. The depiction and use of boundaries, geographic names and related data shown on the map and included in lists, tables, documents, and databases on this web site are not warranted to be error free nor do they necessarily imply official endorsement or acceptance by GDACS or its member organizations.

> 8\. GDACS content and data are available free of charge and are licensed under the Creative Commons Attribution 4.0 International (CC BY 4.0), unless specified otherwise for third party or derived products. For more info refer to https://commission.europa.eu/legal-notice_en#copyright-notice

> 9\. THE GDACS STAKEHOLDERS AND ADVISORY BOARD (INCLUDING BUT NOT LIMITED TO THE EUROPEAN COMMISSION, UN-OCHA AND UNOSAT) DO NOT ASSUME ANY RESPONSIBILITY OR LIABILITY WHATSOEVER WITH REGARD TO THE INFORMATION PROVIDED BY GDACS AND WILL NOT BE LIABLE FOR ANY DAMAGE, INJURY OR LOSS OF LIFE THAT MIGHT RESULT FROM THE USE OF ITS CONTENT.
